# DeployTrace Architecture

## Current Phase 0 implementation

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
- `tests/` contains Vitest/Supertest tests that inject readiness outcomes and
  do not rely on an external database.

## Planned capabilities

The following components are not implemented yet:

- React frontend and authentication
- User, Service, Deployment, Incident, and HealthCheck persistence models
- Service health-check scheduling and incident detection
- Deployment history and 24-hour incident/deployment context

Planned monitoring behavior is to create an incident after repeated failed
checks and resolve it after successful checks. Deployment timing will provide
investigation context, not establish causation.
