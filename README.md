# DeployTrace

DeployTrace is an application monitoring and incident management platform
designed to help teams investigate service failures by bringing service
health, deployment history, and incident context together.

## Project summary

The planned platform monitors registered services, detects repeated health
check failures, and helps investigate incidents alongside recent deployments.
Deployment timing is intended to provide context, not prove causation.

## Current status

The project is under active development. The backend currently provides an
Express API health endpoint at `GET /api/health` and connects to MongoDB at
startup. The broader monitoring, deployment, incident, and frontend features
are planned.

## Technology

- Node.js and Express
- MongoDB and Mongoose
- Zod
- React frontend (planned)

## Run the backend

Configure `MONGODB_URI` and any other required environment variables in the
repository-root `.env` file. Then run:

```powershell
cd server
npm install
npm run dev
```

The API listens on port `4000` by default. Check `http://localhost:4000/api/health`
to verify it is responding.

## Documentation

- [Architecture](docs/architecture.md)
- [Code0 Development Experience](docs/code0-experience.md)
