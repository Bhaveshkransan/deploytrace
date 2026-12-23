# DeployTrace

DeployTrace is a service monitoring and incident investigation application.
The current implementation includes local infrastructure, the API foundation,
and cookie-based user authentication.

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

Install dependencies and run the backend from a second terminal:

```powershell
Set-Location server
npm ci
npm run dev
```

Run automated checks from `server`:

```powershell
npm test
npm run lint
npm run format:check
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

## Implemented and planned

Implemented: local MongoDB Compose configuration, validated environment
configuration, Express security/CORS/error middleware, startup and graceful
shutdown, health/readiness endpoints, cookie-based authentication, and
authenticated owner-scoped service and deployment APIs. Passwords are
bcrypt-hashed, sessions use signed HTTP-only cookies, and unsafe requests are
restricted to the configured frontend origin. Service history and counters
start in `unknown` state until the monitoring scheduler is implemented. Health
URL validation blocks non-public, reserved and private destinations; the only
private exception is an exact loopback demo URL when
`ENABLE_LOCAL_DEMO=true` and `LOCAL_DEMO_HEALTH_URL` explicitly matches it.

Planned: scheduled health checks and automatic incident detection/recovery,
24-hour deployment correlation, incident workflows, the local demo process
and frontend. Service readiness is not yet monitored automatically.

See [architecture](docs/architecture.md) and
[Code0 Development Experience](docs/code0-experience.md).
