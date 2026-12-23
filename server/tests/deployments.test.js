import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import Deployment from '../src/models/Deployment.js';
import HealthCheck from '../src/models/HealthCheck.js';
import Service from '../src/models/Service.js';
import User from '../src/models/User.js';
import { createSessionToken } from '../src/services/authService.js';
import {
  clearTestCollections,
  connectToTestDatabase,
} from './helpers/testDatabase.js';

const origin = 'http://localhost:5173';
const app = createApp({ clientUrl: origin });
let owner;
let otherUser;
let service;
let otherService;
let ownerCookie;
let otherCookie;

function cookieFor(user) {
  return `deploytrace_session=${createSessionToken(user._id)}`;
}

beforeAll(() => connectToTestDatabase('deploytrace_deployments_test'));
beforeEach(async () => {
  await clearTestCollections(User, Service, HealthCheck, Deployment);
  owner = await User.create({
    name: 'Deployment Owner',
    email: 'deployments-owner@example.test',
    passwordHash: 'test-hash',
  });
  otherUser = await User.create({
    name: 'Other User',
    email: 'deployments-other@example.test',
    passwordHash: 'test-hash',
  });
  service = await Service.create({
    ownerId: owner._id,
    name: 'Gateway',
    environment: 'production',
    healthUrl: 'https://gateway.example.test/health',
  });
  otherService = await Service.create({
    ownerId: otherUser._id,
    name: 'Other Service',
    environment: 'production',
    healthUrl: 'https://other.example.test/health',
  });
  ownerCookie = cookieFor(owner);
  otherCookie = cookieFor(otherUser);
});
afterAll(async () => {
  await mongoose.disconnect();
});

describe('deployment management', () => {
  it('records a deployment with the authenticated user and server timestamp', async () => {
    const before = Date.now();
    const response = await request(app)
      .post(`/api/services/${service._id}/deployments`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({
        version: 'v2.4.0',
        commitSha: 'a'.repeat(40),
        message: 'Release checkout changes',
      })
      .expect(201);
    const deployment = response.body.data.deployment;

    expect(deployment).toMatchObject({
      serviceId: String(service._id),
      version: 'v2.4.0',
      commitSha: 'a'.repeat(40),
      message: 'Release checkout changes',
      deployedBy: String(owner._id),
    });
    expect(Date.parse(deployment.deployedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(deployment.deployedAt)).toBeLessThanOrEqual(Date.now());
  });

  it('rejects invalid metadata and future deployment times', async () => {
    const invalidSha = await request(app)
      .post(`/api/services/${service._id}/deployments`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ version: 'v1', commitSha: 'not-a-commit' })
      .expect(400);
    expect(invalidSha.body.error.code).toBe('VALIDATION_ERROR');

    const future = await request(app)
      .post(`/api/services/${service._id}/deployments`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({
        version: 'v1',
        deployedAt: new Date(Date.now() + 60_000).toISOString(),
      })
      .expect(400);
    expect(future.body.error.details[0].field).toBe('deployedAt');
  });

  it('lists deployments newest first with bounded pagination', async () => {
    const oldest = new Date(Date.now() - 3_000);
    const newest = new Date(Date.now() - 1_000);
    await Deployment.create([
      {
        serviceId: service._id,
        deployedBy: owner._id,
        version: 'v1',
        deployedAt: oldest,
      },
      {
        serviceId: service._id,
        deployedBy: owner._id,
        version: 'v2',
        deployedAt: newest,
      },
      {
        serviceId: otherService._id,
        deployedBy: otherUser._id,
        version: 'other-service',
        deployedAt: newest,
      },
    ]);

    const response = await request(app)
      .get(`/api/services/${service._id}/deployments?page=1&limit=1`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(response.body.data.deployments).toHaveLength(1);
    expect(response.body.data.deployments[0].version).toBe('v2');
    expect(response.body.data.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it('requires an owned service and validates identifiers', async () => {
    await request(app)
      .post(`/api/services/${service._id}/deployments`)
      .set('Origin', origin)
      .set('Cookie', otherCookie)
      .send({ version: 'v1' })
      .expect(404);
    await request(app)
      .get('/api/services/not-an-id/deployments')
      .set('Cookie', ownerCookie)
      .expect(400);
    await request(app)
      .get(`/api/services/${service._id}/deployments`)
      .expect(401);
  });
});
