# DeployTrace Architecture

## Current implementation

DeployTrace currently consists of an Express API in `server/` and a local
MongoDB 8.0 service defined by the repository-root `compose.yaml`. The
database uses a named volume and is published only on the host loopback
interface. The root `.env` is loaded relative to the backend configuration
module, validated with Zod, and excluded from Git.

### Backend request flow

- `src/app.js` configures Express, Helmet, CORS, JSON limits, request logging,
  API routes, and centralized 404/error responses. Importing it does not start
  the HTTP server or connect to MongoDB.
- `src/server.js` validates configuration, connects to MongoDB, starts the
  listener, and handles SIGINT/SIGTERM shutdown.
- `src/config/database.js` manages the Mongoose connection and bounded database
  readiness ping.
- `GET /api/health` reports API process health. `GET /api/ready` verifies the
  MongoDB connection and ping.
- Authentication routes support registration, login, logout and the current
  user. Passwords are stored as bcrypt hashes; JWT sessions are signed and
  carried in HTTP-only, seven-day cookies. CORS allows the configured client
  origin with credentials, and unsafe API requests require that origin.
- `User` records have a normalized unique email and exclude password hashes
  from default queries and API responses.
- `Service` records are scoped to an owner and uniquely indexed by owner,
  name and environment. Service APIs require authentication, validate IDs and
  paginate lists/check history.
- Health URL resolution rejects any host with a private, reserved, loopback,
  link-local or otherwise non-global answer. Requests pin the HTTP connection
  to the validated IP, do not follow redirects, have a bounded timeout, and
  discard response bodies. The sole private-network exception is the exact
  configured loopback demo endpoint while local demo mode is enabled.
- `HealthCheck` records are indexed by service and check time and expire after
  seven days. A bounded-concurrency scheduler runs sequential rounds, records
  checks, and stops cleanly during server shutdown.
- Monitoring marks the first two consecutive failures as `failing`, marks a
  service `down` on the third, and opens an automatic incident at that point.
  Two consecutive successful checks are required to resolve an automatic
  incident. Manual incidents remain active until explicitly resolved.
- `Deployment` records belong to a service and authenticated user, validate
  optional commit metadata and reject future timestamps. Service deployment
  queries are owner-scoped, bounded and newest-first.
- `Incident` records support owner-scoped filtering, status transitions,
  investigation notes, and active-incident uniqueness per service. Incident
  detail includes deployments from the 24 hours before the incident's first
  failure; this provides correlation context, not causal proof. `/api/stats`
  aggregates only the authenticated user's services and records.
- Deleting a service removes its health-check, deployment, and incident
  history before deleting the service record. The implementation uses
  standalone MongoDB-compatible operations rather than transactions.
- `tests/` contains Vitest/Supertest tests. Authentication and service tests
  use guarded, local-only test databases; health/readiness tests inject
  database outcomes.

## Planned capabilities

The following components are not implemented yet:

- Isolated local demo service
- React frontend
- Browser-level end-to-end workflow tests
- Continuous integration workflows

The API and backend tests cover monitoring, incident workflows, deployment
context, and statistics. The interactive web application and demo service are
still planned.
