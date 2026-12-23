# AI-Assisted Development Experience

## Project Information

- **Project:** DeployTrace
- **Developer:** Bhavesh Gangurde
- **Tool evaluated:** Code0 VS Code Extension
- **Technology stack:** MongoDB, Express.js, React.js, Node.js

## Overview

During the development of DeployTrace, I used Code0 to
investigate implementation issues, review application logic,
understand engineering decisions and identify potential
improvements.

My approach was to independently verify AI-generated
recommendations through source code inspection, automated
tests and manual application testing.

I also used GitHub Copilot and ChatGPT for development,
troubleshooting and documentation assistance.

The following four activities describe my experience
specifically with Code0.

---

## Activity 1 — Debugging Express Application Initialization

### Problem

The backend initially failed to start with the following error.

> SyntaxError: The requested module './app.js' does not provide an export named 'default'

### How Code0 Helped

Code0 explained the difference between named and default
exports in ES modules and identified a mismatch between
the application module and the server entry point.

It also explained the benefits of separating Express
application configuration from server initialization.

### Independent Verification

I inspected the following files.

- `server/package.json`
- `server/src/app.js`
- `server/src/server.js`

I confirmed that the application file was empty while
the server entry point expected a default export.

After correcting the application export, I verified the
backend using `GET /api/health`.

The endpoint returned HTTP 200 with a successful response.

### Outcome

The backend started successfully, and Express application
configuration remained separate from server initialization,
making independent application testing easier.

### Limitation Observed

Code0 initially lacked complete repository context and
relied on the supplied error message. Inspecting the
actual files was necessary to confirm its diagnosis.

---

## Activity 2 — Automatic Incident Detection and Recovery

### Problem

The monitoring system needed to distinguish temporary
health-check failures from sustained service outages.

It also needed to prevent duplicate incidents and
premature recovery.

### How Code0 Helped

I requested a review of the monitoring scheduler,
state-transition logic and incident persistence.

Relevant files included:

- `server/src/jobs/monitoringScheduler.js`
- `server/src/utils/monitoringState.js`
- `server/src/services/monitoringService.js`
- `server/src/models/Incident.js`

Code0 explained consecutive failure counters, recovery
thresholds, active incident checks and database-level
duplicate prevention.

It also identified potential concurrency and timestamp
handling considerations.

### Independent Verification

I inspected the monitoring state-transition implementation
and compared it with actual application behavior.

| Condition | Expected behavior |
|---|---|
| First failed check | Service enters failing state |
| Second failed check | Monitoring continues |
| Third consecutive failure | Service becomes down |
| Existing active incident | Duplicate creation is suppressed |
| First recovery check | Automatic incident remains active |
| Second consecutive success | Automatic incident can resolve |

I performed a live outage simulation using the included
demonstration application.

1. Registered Payments API as a monitored service.
2. Confirmed successful HTTP 200 responses.
3. Changed the demonstration service to unhealthy mode.
4. Observed consecutive HTTP 503 responses.
5. Confirmed automatic incident creation.
6. Changed the incident status to Investigating.
7. Added an investigation note.
8. Restored the demonstration service.
9. Observed automatic incident resolution.

### Outcome

DeployTrace recorded a single automatic incident during
the demonstrated outage.

After successful recovery, investigation notes and
deployment information remained available.

The dashboard displayed a five-minute resolution duration.

### Engineering Judgment

Code0 raised a concern about preserving the original
failure timestamp during incomplete recovery.

After inspecting the implementation, I retained this
behavior for active automatic incidents because a single
successful check does not establish sustained recovery.

Concurrent monitoring across multiple application
instances remains an opportunity for future testing.

---

## Activity 3 — Authentication and Authorization Review

### Problem

DeployTrace stores user-specific services, deployments
and incidents.

Protected operations must authenticate requests and
restrict access to resources owned by the current user.

### How Code0 Helped

I requested a review of authentication middleware,
ownership enforcement, request validation and session
management.

Relevant components included:

- `server/src/middleware/requireAuthentication.js`
- `server/src/middleware/validateBody.js`
- `server/src/services/serviceService.js`
- `server/src/services/incidentService.js`
- `server/src/services/authService.js`

Code0 explained the authentication flow, cookie-based
sessions, request validation and ownership-related helpers.

### Independent Verification

I inspected the implementation to verify the actual
database query conditions.

The service ownership lookup includes both the requested
resource identifier and the authenticated owner's identifier.

`Service.findOne({ _id: serviceId, ownerId })`

I also confirmed explicit MongoDB identifier validation
through the following method.

`mongoose.isObjectIdOrHexString(value)`

Repository inspection identified an existing incident
test covering ownership, identifier validation and
investigation notes.

The backend test suite subsequently completed with
50 passing tests.

### Limitations Observed

Code0 initially suggested that malformed MongoDB
identifiers might reach generic error handling.

Independent inspection revealed explicit identifier
validation in relevant service functions.

Code0 also reported limited visibility into existing
ownership tests. Repository inspection identified
existing coverage for these behaviors.

### Outcome

The review improved my understanding of authentication,
authorization and validation as separate responsibilities.

I retained the existing ownership checks and avoided
unnecessary implementation changes based on assumptions.

This activity was a focused implementation review
rather than a comprehensive security audit.

---

## Activity 4 — Deployment Correlation Review

### Problem

When a monitored service experiences an outage,
developers need relevant deployment information
to support investigation.

The system must avoid associating unrelated services
or future deployments with an earlier incident.

### How Code0 Helped

I requested a review of deployment correlation,
time-window calculations, database queries and
existing automated tests.

Relevant files included:

- `server/src/services/incidentService.js`
- `server/src/controllers/incidentController.js`
- `server/tests/incidents.test.js`

Code0 identified the `getIncidentContext` implementation
and explained the 24-hour correlation window.

The review identified the following behavior.

- Deployments are restricted to the affected service.
- The window begins 24 hours before the incident.
- Deployments after the incident start are excluded.
- Both time boundaries are inclusive.
- Deployment results are ordered newest first.
- The query limits the number of returned records.

### Independent Verification

I performed a manual deployment and incident simulation.

| Event | Observed value |
|---|---|
| Service | Payments API |
| Environment | Production label in local demonstration |
| Simulated deployment | v1.2.0 |
| Example commit reference | a8f3c21 |
| Deployment time | 23 December 2026, 7:59:35 PM |
| Incident start | 23 December 2026, 8:00:18 PM |
| Time between events | 43 seconds |
| Failure reason | HTTP 503 |

The incident details displayed the recorded deployment
in the deployment context section.

The deployment information remained available after
automatic incident resolution.

Code0 also identified an existing automated test covering
the inclusive correlation window and nearby out-of-range
timestamps.

![Code0 reviewing deployment correlation and identifying additional test coverage opportunities](screenshots/code0-deployment-review.png)

*Caption: Code0 reviewing deployment correlation and identifying additional
test coverage opportunities.*

### Outcome

The demonstrated workflow successfully associated a
recent deployment with the affected service's incident.

The interface explicitly communicates that deployment
timing provides investigation context without establishing
the cause of an outage.

### Remaining Testing Opportunities

The review identified opportunities for additional
regression testing.

- Cross-service deployment exclusion.
- Ordering of deployments with identical timestamps.
- Maximum correlation result limits.

---

## Verification Summary

| Verification | Result |
|---|---|
| Backend automated tests | 50 passed |
| Frontend automated tests | 3 passed |
| Demo service tests | 3 passed |
| Browser workflow | 1 previously passed |
| Backend lint and formatting | Passed |
| Frontend lint and formatting | Passed |
| Frontend production build | Passed |
| GitHub Actions | Passed on commit 95f88b0 |
| Manual outage simulation | Passed |
| Automatic incident creation | Verified |
| Investigation note persistence | Verified |
| Deployment correlation demonstration | Verified |
| Automatic recovery | Verified |

These results represent the development checkpoints
at which the respective checks were performed.

---

## Overall Experience with Code0

### What Worked Well

- Explaining unfamiliar runtime errors.
- Understanding relationships between application components.
- Reviewing monitoring state transitions.
- Identifying potential edge cases.
- Explaining database query behavior.
- Suggesting additional test coverage.

### Limitations

- Repository context was occasionally incomplete.
- Some conclusions depended on assumptions about helpers.
- Potential concerns required comparison with intended behavior.
- Static inspection alone could not establish runtime correctness.

### My Verification Approach

I followed a consistent process throughout these activities.

1. Define the engineering problem.
2. Request a focused explanation or review.
3. Inspect the relevant implementation.
4. Compare recommendations with actual requirements.
5. Verify behavior through tests or manual experiments.
6. Accept, modify or reject recommendations based on evidence.

### Key Learnings

The most valuable aspect of Code0 was having an additional
perspective on implementation decisions.

The monitoring review helped me reason about recovery
thresholds and duplicate prevention.

The authorization review demonstrated the importance of
inspecting actual database queries.

The deployment review reinforced the distinction between
correlation and causation.

I remained responsible for evaluating recommendations,
understanding the implementation and verifying application
behavior.