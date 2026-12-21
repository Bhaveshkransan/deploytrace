# DeployTrace Architecture

## Overview

DeployTrace uses a client-server architecture with a React
frontend, Express REST API and MongoDB database.

## Frontend

The React application provides interfaces for authentication,
service management, deployment history and incident investigation.

## Backend

The Express application separates responsibilities into:

- Routes
- Controllers
- Services
- Models
- Middleware
- Validators
- Background jobs

## Planned Data Models

- User
- Service
- Deployment
- Incident
- HealthCheck

## Monitoring Design

A background job periodically checks registered services.

Three consecutive failures trigger an automatic incident.
Two consecutive successful checks resolve an automatic incident.

## Deployment Correlation

Deployments from the 24 hours preceding the first failure
are displayed during incident investigation.

Temporal correlation provides investigation context and
does not establish causation.

## Status

Proposed architecture. Implementation and validation in progress.
