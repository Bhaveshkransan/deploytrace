# DeployTrace

DeployTrace is a self-hostable monitoring and incident-investigation workspace
for small teams. It checks registered HTTP health endpoints, tracks service
health history, creates incidents during sustained outages, and provides a
clear operational context for incident review.

![DeployTrace dashboard](docs/screenshots/dashboard.png)

## Problem and solution

Service failures are often detected after users report them, while health
history, investigation notes, and deployment records remain scattered across
different tools. DeployTrace centralizes service monitoring and incident
management in one dashboard. Teams can record deployments, investigate
incidents, and correlate recent deployment timing with outages. This timing is
explicitly presented as investigative context, not proof of causation.

## Core features

- Account registration and login with cookie-based sessions.
- Owner-scoped service, health-check, deployment, incident, and statistics
  APIs, surfaced through a React dashboard.
- Configurable periodic health checks with response time and status history.
- Automatic incidents after repeated failures, plus manual incident
  creation, investigation notes, and explicit status changes.
- Recent deployment context on incident details.
- Local MongoDB setup and a configurable demo health endpoint.
- API liveness/readiness endpoints and a bounded-concurrency monitoring
  scheduler.

## Interface walkthrough

<details>
<summary><strong>Services and monitoring</strong></summary>

The service workspace displays registered environments and supports service
management.

![Services and environments](docs/screenshots/services-environments.png)

The monitoring view shows endpoint status, health history, and service-level
operational state.

![Service monitoring](docs/screenshots/service-monitoring.png)

</details>

<details>
<summary><strong>Outage and incident workflow</strong></summary>

When repeated health checks fail, DeployTrace marks the service as down and
opens an automatic incident.

![Service outage](docs/screenshots/service-outage.png)

The incident timeline records status and investigation activity chronologically.

![Incident timeline](docs/screenshots/incident-timeline.png)

Incident details bring together status, investigation notes, and nearby
deployment context.

![Incident investigation](docs/screenshots/incident-investigation.png)

After sustained recovery, DeployTrace resolves the automatic incident and
restores the service to a healthy state.

![Incident resolved](docs/screenshots/incident-resolved.png)

</details>

## Technology

- **MERN:** MongoDB 8.0, Express 5, React 19, and Node.js.
- Mongoose, Zod, JWT, bcryptjs, Helmet, and Vitest/Supertest on the backend.
- Vite, React Router, Vitest, and Testing Library on the frontend.
- Node's built-in test runner for the demo service.
- Docker Compose for local MongoDB and GitHub Actions for CI.

## Architecture

```mermaid
flowchart LR
    Browser[React dashboard] -->|HTTP API and session cookie| API[Express API]
    API -->|Mongoose| DB[(MongoDB)]
    Scheduler[Scheduler in API process] -->|health check| Demo[Local demo service]
    Scheduler -->|health check| External[Registered public HTTP endpoint]
    Scheduler -->|monitoring data| DB
    API -->|services, incidents, deployments, statistics| Browser
```

See [the architecture document](docs/architecture.md) for request/data flows,
models, lifecycle details, security boundaries, and tradeoffs.

## Repository structure

```text
.
├── .github/workflows/ci.yml  # Independent backend, frontend, and demo CI jobs
├── client/                   # React/Vite dashboard
├── demo-app/                 # Local HTTP health-check target
├── docs/
│   ├── architecture.md
│   └── code0-experience.md
├── server/                   # Express API, models, scheduler, and tests
├── .env.example              # Safe local configuration template
└── compose.yaml              # MongoDB 8.0 service
```

## Prerequisites

- Git
- Node.js 22 (22.12 or newer) and npm
- Docker Desktop with Docker Compose v2, or a MongoDB 8.0 instance

## Clone, configure, and start locally

The backend loads `.env` from the repository root. Start in PowerShell:

```powershell
git clone https://github.com/Bhaveshkransan/deploytrace.git
Set-Location deploytrace
Copy-Item .env.example .env
```

Generate a private JWT signing key, then edit `.env` and replace the
`JWT_SECRET` placeholder with the generated value. For the demo walkthrough,
also set `ENABLE_LOCAL_DEMO=true` and retain the exact
`LOCAL_DEMO_HEALTH_URL=http://127.0.0.1:5001/health` value:

```powershell
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
notepad .env
```

The `.env` file and generated key are local only; never commit them. All
required backend settings and defaults are represented in `.env.example`.

### Start MongoDB with Docker

From the repository root:

```powershell
docker compose up -d mongodb
docker compose ps
```

MongoDB 8.0 is bound to the host loopback address and persists data in the
`mongodb_data` volume. The health check waits for a successful database ping.
The optional `MONGODB_PORT` setting changes the published host port; update
`MONGODB_URI` to use the same port. To stop the container without deleting its
data, run `docker compose down`.

### Start the demo service

In a first terminal, from the repository root:

```powershell
Set-Location demo-app
npm ci
npm run dev
```

The demo listens on `http://127.0.0.1:5001` and returns a healthy response from
`/health` by default.

### Start the API

In a second terminal:

```powershell
Set-Location server
npm ci
npm run dev
```

The API listens on `http://localhost:4000`. Its liveness endpoint is
`GET /api/health`; readiness is `GET /api/ready` and requires a successful
MongoDB ping.

### Start the dashboard

In a third terminal:

```powershell
Set-Location client
npm ci
npm run dev
```

Open `http://localhost:5173`. The dashboard uses the API at
`http://localhost:4000/api` by default. Register an account, add a service
using `http://127.0.0.1:5001/health`, and select an environment.

To build the frontend for production, run `npm run build` from `client`; this
creates ignored output in `client/dist`. This repository does not include
deployment hosting or production infrastructure instructions.

## Environment variables

Copy `.env.example` to `.env`; do not put real secrets in source control.
The backend validates its environment with Zod. `MONGODB_PORT` is consumed by
Compose, not by the API.

| Variable | Required | Default/example | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `4000` | API listening port (1–65535). |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production`; production cookies use `Secure`. |
| `MONGODB_PORT` | No | `27017` | Compose host port for MongoDB. |
| `MONGODB_URI` | Yes | Local URI in `.env.example` | MongoDB connection string. |
| `JWT_SECRET` | Yes | Replace template placeholder | Session signing key, at least 32 characters. Generate a fresh random value as shown above. |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Allowed browser origin for CORS and unsafe-request origin checks. |
| `ALLOW_PRIVATE_URLS` | No | `false` | Accepted legacy setting; it does not disable health-URL address checks. |
| `ENABLE_LOCAL_DEMO` | No | `false` | Enables the narrowly scoped local demo URL exception when set to `true`. |
| `LOCAL_DEMO_HEALTH_URL` | No | `http://127.0.0.1:5001/health` | Exact loopback demo URL allowed when demo mode is enabled. |
| `ENABLE_MONITORING` | No | `true` | Enables the scheduler outside test mode. |
| `MONITORING_INTERVAL_MS` | No | `30000` | Delay between completed monitoring rounds (1,000–86,400,000 ms). |
| `MONITORING_TIMEOUT_MS` | No | `5000` | Maximum endpoint check duration (100–30,000 ms). |
| `MONITORING_CONCURRENCY` | No | `5` | Maximum simultaneous service checks (1–25). |

## API overview

All API routes use the `http://localhost:4000/api` base URL. Authenticated
browser requests that change data must send the configured `Origin`; the
frontend client includes credentials to retain the session cookie.

| Method and path | Purpose |
| --- | --- |
| `GET /health`, `GET /ready` | API liveness and MongoDB readiness. |
| `POST /auth/register`, `POST /auth/login` | Create an account and start a session. |
| `POST /auth/logout`, `GET /auth/me` | Clear the session and retrieve the current user. |
| `GET /services`, `POST /services` | List or register the signed-in user's services. |
| `GET /services/:id`, `PATCH /services/:id`, `DELETE /services/:id` | Read, update, or remove an owned service. |
| `GET /services/:id/checks` | Read paginated health-check history. |
| `GET /services/:serviceId/deployments`, `POST /services/:serviceId/deployments` | List or manually record an owned service's deployments. |
| `GET /incidents`, `POST /incidents` | List owned incidents or create a manual incident. |
| `GET /incidents/:id`, `PATCH /incidents/:id` | Read incident context or update allowed status/details. |
| `POST /incidents/:id/notes` | Add an investigation note. |
| `GET /stats` | Read statistics for the authenticated user's services and records. |

Request bodies and filters are validated; errors use a JSON `error` object with
a code and message. Lists are paginated and capped.

## Authentication and ownership

Passwords are hashed with bcrypt. The API signs seven-day HS256 JWTs and sends
them in an HTTP-only, SameSite=Lax cookie; cookies are Secure in production.
The API revalidates the user for authenticated requests. Login attempts are
rate-limited, and unsafe API requests must have the configured client origin.
Authentication is account-based; team roles and shared workspaces are not
implemented.

Service queries are scoped to the current account. Incident and deployment
lookups first verify access through an owned service, and statistics aggregate
only that account's data. MongoDB does not provide a separate tenant/workspace
layer.

## Monitoring, incidents, and deployment correlation

Monitoring starts with the API (unless disabled), runs an initial round, and
then schedules the next round after the current one completes. It limits
concurrency, avoids overlapping rounds, records response results, and stores
health-check history with a seven-day TTL. A check succeeds only for an HTTP
2xx response. The default interval is 30 seconds; each endpoint check is
bounded by the configured timeout.

The first two consecutive failures mark a service `failing`; the third marks
it `down` and opens an automatic incident. A successful check resets the
failure count; two consecutive successes resolve an active automatic incident
and return the service to `healthy`. Manual incidents are not auto-resolved.
Incident statuses may transition from `open` to `investigating` or `resolved`,
and from `investigating` to `open` or `resolved`; resolved incidents are
terminal.

Deployments are entered by users; there is no CI/CD provider integration.
Incident detail shows up to 100 deployments in the 24 hours ending at the
incident start time (the first recorded failure for an automatic incident).
This is a time-window correlation heuristic, not causal analysis: it does not
prove that a deployment caused an incident and can omit older or unrelated
events.

## Demo failure and recovery walkthrough

With MongoDB, API, and demo service running, register/sign in to the dashboard
and add the demo health URL above. The default demo responds with HTTP 200.
Use the demo terminal to switch it to an unhealthy response:

1. Stop the healthy demo process with `Ctrl+C`.
2. From `demo-app`, start it in unhealthy mode:

   ```powershell
   $env:DEMO_HEALTH_STATUS = 'unhealthy'
   npm start
   ```

3. Allow three consecutive checks. With the default 30-second interval,
   automatic incident creation can take up to about one minute after the first
   check. The endpoint returns HTTP 503; the service becomes `down` and an
   automatic incident appears in the dashboard.
4. Stop the unhealthy demo process with `Ctrl+C`, then restart it healthy:

   ```powershell
   $env:DEMO_HEALTH_STATUS = 'healthy'
   npm start
   ```

5. After two successful checks (normally about 30 seconds between those
   checks), the automatic incident resolves and the service becomes healthy.

The setting is applied when the demo process starts; explicitly set it to
`healthy` for recovery.

## Tests and verification

Run commands from each package directory:

```powershell
# Backend (requires a local MongoDB instance)
Set-Location server
npm ci
npm test
npm run lint
npm run format:check

# Frontend
Set-Location ..\client
npm ci
npm test
npm run lint
npm run format:check
npm run build

# Demo service
Set-Location ..\demo-app
npm ci
npm test
```

The previously verified results are:

- Backend: 50 tests passed.
- Frontend: 3 tests passed.
- Demo: 3 tests passed.
- Browser workflow: 1 previously passed.
- Frontend production build passed.
- Live automatic outage and recovery demonstrated.
- GitHub Actions passed on commit `95f88b0`.
- PR #1 passed all six checks.

These results were not rerun as part of this documentation cleanup. Backend
integration tests use separate databases named for each test suite and refuse
non-local MongoDB hosts. The GitHub Actions backend job uses a MongoDB 8.0
service with a readiness health check.

## Security considerations

- Keep `.env` and JWT signing keys private; use a distinct high-entropy secret
  for each environment and rotate exposed keys.
- Health URL checks reject non-public, reserved, loopback, and link-local
  destinations and pin requests to a validated address. The only private
  exception is the exact configured loopback demo URL with
  `ENABLE_LOCAL_DEMO=true`; redirects are not followed.
- Use HTTPS in production and configure `CLIENT_URL` to the exact trusted
  frontend origin.
- Password hashes are excluded from default user queries and API responses;
  session cookies are HTTP-only.
- This application has not been presented as independently audited or
  production hardened.

## Known limitations and future improvements

- Deployment events are manual, and timestamp correlation does not establish
  cause.
- There are no team roles, notifications, or external monitoring integrations.
- Monitoring thresholds are fixed at three failures to open and two successes
  to auto-resolve; the scheduler is process-local.
- Service deletion and related history cleanup use separate MongoDB operations
  rather than a transaction, so failures can leave partial cleanup.
- Future work could add integrations, configurable policies, richer
  operational analytics, and workspace roles after the core requirements are
  defined.

## Code0 experience

Code0 was used for four genuine development activities:

1. **Express initialization debugging:** Code0 suggested separating application
   configuration from server startup and checking ES module exports. This was
   independently confirmed by inspecting `server/src/app.js` and
   `server/src/server.js`, and by a successful backend health request.
2. **Monitoring and recovery review:** Code0 suggested checking consecutive
   failure counters, duplicate incidents, and sustained recovery. Source
   inspection and a live demo verified automatic incident creation and
   resolution without duplicate incidents.
3. **Authentication and authorization review:** Code0 suggested reviewing
   cookie sessions, request validation, and owner-scoped database queries.
   Inspection of the middleware and service methods verified explicit
   ownership checks and identifier validation.
4. **Deployment-correlation review:** Code0 suggested reviewing the 24-hour
   window, service restriction, inclusive boundaries, and ordering. Inspection
   of the implementation and an existing correlation test, plus a manual
   simulation, confirmed that deployment timing is shown only as context.

Full details, limitations, and verification notes are recorded in
[docs/code0-experience.md](docs/code0-experience.md).

GitHub Copilot and ChatGPT were also used for development, troubleshooting,
and documentation assistance. Code0 recommendations were not accepted without
independent source review and verification.
