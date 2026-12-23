# DeployTrace

DeployTrace is a service monitoring and incident investigation application.
It includes a secure API, scheduled health monitoring, incident workflows,
deployment correlation, a local demonstration service, and a React dashboard.

## Prerequisites

- Node.js 20.19 or newer and npm
- Docker Desktop running with Docker Compose v2
- Git

## Local setup

From the repository root, create the ignored environment file if it does not
already exist:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Set `JWT_SECRET` in `.env` to the generated value. The local MongoDB URI is
`mongodb://127.0.0.1:27017/deploytrace`. Do not commit `.env`.

Start MongoDB from the repository root:

```powershell
docker compose config --quiet
docker compose up -d
docker compose ps
```

MongoDB 8.0 is bound to loopback only and stores data in the persistent
`mongodb_data` named volume. To use a different local host port, set
`MONGODB_PORT` in `.env` and update `MONGODB_URI` to match.

Install and start the demo service from a terminal:

```powershell
Set-Location demo-app
npm ci
npm run dev
```

Install and start the API in a second terminal:

```powershell
Set-Location server
npm ci
npm run dev
```

Install and start the dashboard in a third terminal:

```powershell
Set-Location client
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite binds to loopback; the configured browser
origin is `http://localhost:5173`. The API reads the root `.env`. For a fresh
checkout, set `ENABLE_LOCAL_DEMO=true` and keep
`LOCAL_DEMO_HEALTH_URL=http://127.0.0.1:5001/health` to allow exactly the
loopback demo health endpoint. Private destinations remain blocked otherwise.
The development `.env` in this workspace is already configured for these
values. Do not commit it.

Run backend checks from `server`:

```powershell
npm test
npm run lint
npm run format:check
npm audit
```

Run frontend checks from `client`:

```powershell
npm test
npm run lint
npm run format:check
npm run build
npm audit
```

Run demo service checks from `demo-app`:

```powershell
npm test
```

## API endpoints

- `GET http://localhost:4000/api/health` reports API process health.
- `GET http://localhost:4000/api/ready` pings MongoDB and returns HTTP 200
  only when the database is ready; otherwise it returns HTTP 503.
- `POST /api/auth/register`, `POST /api/auth/login`,
  `POST /api/auth/logout`, and `GET /api/auth/me` provide cookie-based
  authentication. Browser requests that change data must send the configured
  client `Origin`; clients must preserve the HTTP-only session cookie.
- `GET/POST /api/services`, `GET/PATCH/DELETE /api/services/:id`, and
  `GET /api/services/:id/checks` manage authenticated, owner-scoped services.
  Lists are paginated and capped.
- `GET/POST /api/services/:id/deployments` records and lists manually
  documented deployments. Newest deployments are returned first; supplied
  deployment times cannot be in the future.
- `GET /api/incidents`, `POST /api/incidents`,
  `GET/PATCH /api/incidents/:id`, and
  `POST /api/incidents/:id/notes` provide owner-scoped incident investigation.
  Automatic incidents open after three consecutive failed checks and resolve
  after two consecutive successful checks. Manual incidents are never
  auto-resolved.
- `GET /api/stats` returns owner-scoped service, incident, deployment, and
  average resolution statistics.
- Incident details include deployments from the 24 hours before the first
  recorded failure. This timing is investigation context, not proof that a
  deployment caused an outage.
- The React dashboard supports registration/login, service registration and
  history, deployment records, incident creation and status updates, notes,
  and workspace statistics. Session cookies are sent with credentialed API
  requests.

To demonstrate an outage, stop the demo service and restart it with
`$env:DEMO_HEALTH_STATUS='unhealthy'; npm start` from `demo-app`. After three
failed checks, the API opens an automatic incident. Restart the demo service
without that variable to return it to healthy; two successful checks resolve
the automatic incident.

## Implemented and planned

Implemented: local MongoDB Compose configuration; validated environment;
Express security, CORS, error middleware, graceful startup and shutdown;
health/readiness endpoints; cookie-based authentication; owner-scoped service,
deployment, incident, and statistics APIs; scheduled health checks; the
loopback-only demo service; and the React dashboard.
Passwords are bcrypt-hashed, sessions use signed HTTP-only cookies, and unsafe
requests are restricted to the configured frontend origin. Health URL
validation blocks non-public, reserved, and private destinations; the only
private exception is an exact loopback demo URL when
`ENABLE_LOCAL_DEMO=true` and `LOCAL_DEMO_HEALTH_URL` explicitly matches it.

Current limitations: deployments are entered manually (no CI-provider
integration); the monitoring policy uses three consecutive failures to open an
incident and two consecutive successes to resolve automatic incidents;
service deletion and history cleanup use separate standalone MongoDB
operations; and the application has no multi-user workspace roles or
notifications. Browser-level end-to-end automation and continuous integration
are planned.

See [architecture](docs/architecture.md) and
[Code0 Development Experience](docs/code0-experience.md).
