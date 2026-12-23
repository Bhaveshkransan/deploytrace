import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import Deployment from '../src/models/Deployment.js';
import HealthCheck from '../src/models/HealthCheck.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import User from '../src/models/User.js';
import { createSessionToken } from '../src/services/authService.js';
import {
  clearTestCollections,
  connectToTestDatabase,
} from './helpers/testDatabase.js';

const app = createApp({ clientUrl: 'http://localhost:5173' });
let owner;
let otherUser;

beforeAll(() => connectToTestDatabase('deploytrace_stats_test'));
beforeEach(async () => {
  await clearTestCollections(User, Service, HealthCheck, Deployment, Incident);
  owner = await User.create({
    name: 'Stats Owner',
    email: 'stats-owner@example.test',
    passwordHash: 'test-hash',
  });
  otherUser = await User.create({
    name: 'Other User',
    email: 'stats-other@example.test',
    passwordHash: 'test-hash',
  });
});
afterAll(async () => {
  await mongoose.disconnect();
});

function cookieFor(user) {
  return `deploytrace_session=${createSessionToken(user._id)}`;
}

describe('dashboard statistics', () => {
  it('aggregates real user-scoped counts and resolution durations', async () => {
    const services = await Service.create([
      {
        ownerId: owner._id,
        name: 'Healthy',
        environment: 'production',
        healthUrl: 'https://healthy.example.test/health',
        status: 'healthy',
      },
      {
        ownerId: owner._id,
        name: 'Failing',
        environment: 'production',
        healthUrl: 'https://failing.example.test/health',
        status: 'failing',
      },
      {
        ownerId: owner._id,
        name: 'Down',
        environment: 'production',
        healthUrl: 'https://down.example.test/health',
        status: 'down',
      },
      {
        ownerId: owner._id,
        name: 'Unknown',
        environment: 'production',
        healthUrl: 'https://unknown.example.test/health',
      },
      {
        ownerId: otherUser._id,
        name: 'Other Healthy',
        environment: 'production',
        healthUrl: 'https://other.example.test/health',
        status: 'healthy',
      },
    ]);
    const now = Date.now();
    await Deployment.create([
      {
        serviceId: services[0]._id,
        deployedBy: owner._id,
        version: 'recent',
        deployedAt: new Date(now - 1000),
      },
      {
        serviceId: services[0]._id,
        deployedBy: owner._id,
        version: 'old',
        deployedAt: new Date(now - 8 * 24 * 60 * 60 * 1000),
      },
      {
        serviceId: services[4]._id,
        deployedBy: otherUser._id,
        version: 'other-user',
        deployedAt: new Date(now - 1000),
      },
    ]);
    await Incident.create([
      {
        serviceId: services[2]._id,
        title: 'Active outage',
        source: 'auto',
        status: 'open',
        isActive: true,
      },
      {
        serviceId: services[0]._id,
        title: 'Resolved outage 1',
        source: 'auto',
        status: 'resolved',
        isActive: false,
        startedAt: new Date(now - 60 * 60 * 1000),
        resolvedAt: new Date(now - 30 * 60 * 1000),
      },
      {
        serviceId: services[1]._id,
        title: 'Resolved outage 2',
        source: 'manual',
        status: 'resolved',
        isActive: false,
        startedAt: new Date(now - 2 * 60 * 60 * 1000),
        resolvedAt: new Date(now - 60 * 60 * 1000),
      },
      {
        serviceId: services[4]._id,
        title: 'Other user outage',
        source: 'auto',
        status: 'resolved',
        isActive: false,
        startedAt: new Date(now - 4 * 60 * 60 * 1000),
        resolvedAt: new Date(now - 3 * 60 * 60 * 1000),
      },
    ]);

    const response = await request(app)
      .get('/api/stats')
      .set('Cookie', cookieFor(owner))
      .expect(200);
    expect(response.body.data).toMatchObject({
      totalServices: 4,
      healthyServices: 1,
      failingServices: 1,
      downServices: 1,
      unknownServices: 1,
      activeIncidents: 1,
      deploymentsLastSevenDays: 1,
    });
    expect(response.body.data.averageResolutionMs).toBe(45 * 60 * 1000);
  });

  it('returns zero counts and a null average when there is no user data', async () => {
    const response = await request(app)
      .get('/api/stats')
      .set('Cookie', cookieFor(owner))
      .expect(200);
    expect(response.body.data).toEqual({
      totalServices: 0,
      healthyServices: 0,
      failingServices: 0,
      downServices: 0,
      unknownServices: 0,
      activeIncidents: 0,
      deploymentsLastSevenDays: 0,
      averageResolutionMs: null,
    });
  });
});
