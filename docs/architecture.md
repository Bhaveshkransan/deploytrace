# DeployTrace Architecture

This document describes the current implementation in `server/`, `client/`,
`demo-app/`, and the repository-root `compose.yaml`.

## System components and data flow

```mermaid
flowchart LR
    Browser[React dashboard] -->|credentialed HTTP requests| API[Express API]
    API -->|Mongoose queries| DB[(MongoDB 8.0)]
    API --> Auth[Authentication and ownership middleware]
    Scheduler[Scheduler in API process] -->|HTTP health check| Demo[Loopback demo service]
    Scheduler -->|HTTP health check| Endpoint[Registered public endpoint]
    Scheduler -->|health history and state updates| DB
    API -->|service/incident/deployment/statistics JSON| Browser
```

- `client/` is a React/Vite single-page application. Its API client targets
  `http://localhost:4000/api` by default and sends credentialed requests.
- `server/src/app.js` composes Express middleware and API routes. It does not
  listen or connect to MongoDB on import.
- `server/src/server.js` validates configuration, connects to MongoDB, starts
  the HTTP listener, starts monitoring when enabled, and handles shutdown.
- `server/src/config/database.js` connects through Mongoose and provides a
  bounded readiness ping. `/api/health` reports process liveness;
  `/api/ready` reports whether the database can be reached.
- `server/src/jobs/monitoringScheduler.js` runs bounded-concurrency rounds and
  waits for each round to finish before scheduling the next.
- `demo-app/` is a dependency-free HTTP target bound to `127.0.0.1`. Its
  `/health` endpoint returns 200 in healthy mode and 503 in unhealthy mode.
- `compose.yaml` defines MongoDB 8.0, loopback-only host port publishing,
  persistent storage, and a ping health check.

### Request and monitoring data flow

The browser sends JSON requests and the session cookie to the API. Express
applies security headers, CORS, body-size limits, cookie parsing, request
logging, origin checks, route validation, authentication, and centralized
error responses. Route/controller/service code performs owner-scoped database
operations through Mongoose.

The scheduler selects registered services, checks each endpoint, records a
`HealthCheck`, updates the service's latest result and consecutive counters,
and creates or resolves an automatic `Incident` at the defined thresholds.
Each worker reports its own failure without preventing other services in that
round from being checked.

## Database models and relationships

All models use MongoDB ObjectIds. Ownership is enforced in API queries and
service-level checks; MongoDB relationships are references rather than
relational foreign keys.

| Model | Important fields and relationship |
| --- | --- |
| `User` | Name, normalized unique email, bcrypt `passwordHash`, timestamps. Password hash is excluded from default queries. |
| `Service` | `ownerId → User`, name, environment, health URL, status, consecutive failure/success counters, first failure and latest-check data. Owner/name/environment has a unique index. |
| `HealthCheck` | `serviceId → Service`, success, HTTP status, response time, normalized error, checked time. Indexed by service/time and expires after seven days. |
| `Deployment` | `serviceId → Service`, `deployedBy → User`, version, optional commit SHA/message, deployment time. Indexed by service/time. Created through the authenticated service route. |
| `Incident` | `serviceId → Service`, title, severity, status, `auto` or `manual` source, active flag, failure reason, start/resolution times, embedded notes. A partial unique index allows at most one active incident per service. |
| Incident note | Embedded in `Incident`; message, `authorId → User`, and creation time. Notes are not separate documents. |

Deleting an owned service removes its checks, deployments, and incidents before
deleting the service. These are separate MongoDB operations, not a transaction;
a partial cleanup is possible if an operation fails.

## Authentication lifecycle

1. Registration validates input, normalizes email, hashes the password with
   bcrypt, and creates a `User`.
2. Login verifies credentials and creates an HS256 JWT with a seven-day
   expiration, API issuer, and client audience.
3. The token is sent in an HTTP-only, SameSite=Lax cookie. The cookie is
   `Secure` in production and is cleared by logout.
4. Authentication middleware verifies the token and looks up the current user
   before setting the request principal. Password hashes are not included.
5. Protected service, deployment, incident, and statistics operations scope
   records through the authenticated user and owned service.

Login is rate-limited. CORS allows the configured client origin with
credentials; unsafe API methods also require an exact matching `Origin`.
There is no role, organization, or shared-workspace layer.

## Monitoring lifecycle

When enabled outside test mode, the API starts the scheduler after its
listener. It runs one round immediately and schedules another after the
current round completes. The default interval is 30 seconds; default
concurrency is five; endpoint checks use a bounded timeout. Shutdown waits
for an active round to finish.

For a health URL, the checker accepts HTTP/HTTPS only, rejects credentials,
resolves DNS under a timeout, rejects non-global destination addresses, pins
the request to a validated IP, does not follow redirects, and discards the
response body. The exact configured loopback demo URL is the only private
destination exception, and only when `ENABLE_LOCAL_DEMO=true`. A successful
check is an HTTP 2xx response. Results record status, duration, and a
normalized failure code. Health-check history expires after seven days.

### Service and incident states

- A new service starts `unknown`.
- A failed check increments consecutive failures, clears consecutive
  successes, records the first failure time, and sets `failing` until the
  third consecutive failure; the third sets `down`.
- The third failure opens an automatic high-severity incident if no active
  incident exists for the service.
- A success resets consecutive failures. Once there is an active automatic
  incident, the service stays `failing` after the first success. The second
  consecutive success marks it `healthy` and resolves the automatic incident.
- Manual incidents are never changed by monitor recovery.

Incident status transitions are `open → investigating|resolved` and
`investigating → open|resolved`. `resolved` is terminal. A partial unique
index on active incidents is the final guard against multiple active
incidents for a service.

## Deployment correlation

Users manually create `Deployment` records through an owned service. The API
rejects future deployment timestamps and returns deployments newest-first.
There is no CI-provider webhook or automatic deployment discovery.

Incident detail queries deployments for the same service between 24 hours
before and the incident start time, sorts newest-first, and caps the result at
100. Automatic incident start time is the first recorded failure; manual
incident start time may be user-supplied. The time window supports
investigation, not causal attribution, and cannot establish that a deployment
caused an incident.

## Error handling

- Request body validation returns a structured 400 response; unknown routes
  return a structured 404.
- The centralized Express error handler maps malformed JSON to 400 and
  oversized bodies to 413. Other unexpected errors return a generic 500
  response rather than internal error detail.
- Readiness failures return 503. Monitoring normalizes expected URL/network/
  HTTP failures into check results; a service failure is recorded while other
  checks continue.
- Individual worker and round-level scheduler errors are logged without
  terminating the scheduler. Server startup and shutdown failures set a
  non-zero process exit status.

## Security boundaries

- `.env` is ignored; the committed `.env.example` contains placeholders only.
  The backend validates configuration with Zod and requires a JWT secret of
  at least 32 characters.
- Authentication uses bcrypt password hashes and signed, expiring JWT
  cookies. Cookies are HTTP-only; production cookies require HTTPS.
- CORS and origin checks limit browser access to the configured frontend.
  These checks are not a substitute for authentication or network controls.
- Every resource query uses the current user's ownership or an owned service
  relationship. User-supplied health URLs are subject to SSRF-resistant
  destination validation.
- MongoDB's local Compose port is published on loopback. The demo service also
  listens only on loopback.
- CI has `contents: read`, uses a dummy secret, and does not deploy or use
  external credentials.

## Architectural tradeoffs

- **Process-local scheduling:** Simple to run locally without a queue or
  separate worker, but each API instance would run its own checks. Deployment
  for multiple replicas requires leader election or an external scheduler.
- **Polling and fixed thresholds:** Easy to reason about and demonstrate;
  checks can be delayed by interval/round duration, and thresholds are not
  configurable per service.
- **Manual deployment records:** Avoid provider credentials and integration
  scope, but reduce freshness and completeness of correlation data.
- **MongoDB references and standalone cleanup:** Keep the data model simple
  and avoid transaction assumptions; cascading service deletion is not
  atomic.
- **Seven-day check retention:** Bounds history growth but limits long-term
  trends and incident analysis.
- **Single-account ownership:** Supports personal workspaces but not teams,
  shared access, or role management.
