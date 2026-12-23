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
npm install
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

## Implemented and planned

Implemented: local MongoDB Compose configuration, validated environment
configuration, Express security/CORS/error middleware, startup and graceful
shutdown, health/readiness endpoints, and cookie-based registration, login,
logout, and current-user APIs. Passwords are bcrypt-hashed, sessions use
signed HTTP-only cookies, and unsafe requests are restricted to the configured
frontend origin.

Planned: service registration and monitoring, scheduled health checks,
deployment and incident APIs, 24-hour deployment correlation, and frontend
workflows. The health/readiness checks do not yet monitor registered services.

See [architecture](docs/architecture.md) and
[Code0 Development Experience](docs/code0-experience.md).
