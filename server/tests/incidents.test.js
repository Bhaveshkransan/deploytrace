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

beforeAll(() => connectToTestDatabase('deploytrace_incidents_test'));
beforeEach(async () => {
  await clearTestCollections(User, Service, HealthCheck, Deployment, Incident);
  owner = await User.create({
    name: 'Incident Owner',
    email: 'incident-owner@example.test',
    passwordHash: 'test-hash',
  });
  otherUser = await User.create({
    name: 'Other User',
    email: 'incident-other@example.test',
    passwordHash: 'test-hash',
  });
  service = await Service.create({
    ownerId: owner._id,
    name: 'Checkout API',
    environment: 'production',
    healthUrl: 'https://checkout.example.test/health',
  });
  otherService = await Service.create({
    ownerId: otherUser._id,
    name: 'Other API',
    environment: 'staging',
    healthUrl: 'https://other.example.test/health',
  });
  ownerCookie = cookieFor(owner);
  otherCookie = cookieFor(otherUser);
});
afterAll(async () => {
  await mongoose.disconnect();
});

describe('incident management', () => {
  it('creates manual incidents and prevents concurrent active duplicates', async () => {
    const makeRequest = () =>
      request(app)
        .post('/api/incidents')
        .set('Origin', origin)
        .set('Cookie', ownerCookie)
        .send({
          serviceId: String(service._id),
          title: 'Customer reports checkout errors',
          severity: 'high',
        });
    const responses = await Promise.all([makeRequest(), makeRequest()]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
    const incident = await Incident.findOne({ serviceId: service._id });
    expect(incident).toMatchObject({
      source: 'manual',
      status: 'open',
      severity: 'high',
      isActive: true,
    });
  });

  it('filters and paginates only incidents belonging to the current user', async () => {
    await Incident.create([
      {
        serviceId: service._id,
        title: 'Open incident',
        source: 'manual',
        status: 'open',
        isActive: true,
      },
      {
        serviceId: service._id,
        title: 'Resolved incident',
        source: 'manual',
        status: 'resolved',
        isActive: false,
        resolvedAt: new Date(),
      },
      {
        serviceId: otherService._id,
        title: 'Other user incident',
        source: 'manual',
        status: 'open',
        isActive: true,
      },
    ]);
    const response = await request(app)
      .get('/api/incidents?status=open&page=1&limit=1')
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(response.body.data.incidents).toHaveLength(1);
    expect(response.body.data.incidents[0].title).toBe('Open incident');
    expect(response.body.data.pagination).toMatchObject({
      total: 1,
      totalPages: 1,
    });
  });

  it('enforces ownership, validates identifiers and supports investigation notes', async () => {
    const incident = await Incident.create({
      serviceId: service._id,
      title: 'Investigate elevated latency',
      source: 'manual',
      status: 'open',
      isActive: true,
    });
    await request(app)
      .get(`/api/incidents/${incident._id}`)
      .set('Cookie', otherCookie)
      .expect(404);
    await request(app)
      .get('/api/incidents/not-an-id')
      .set('Cookie', ownerCookie)
      .expect(400);

    const note = await request(app)
      .post(`/api/incidents/${incident._id}/notes`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ message: 'Compared latency against the last deploy.' })
      .expect(201);
    expect(note.body.data.note).toMatchObject({
      authorId: {
        _id: String(owner._id),
        name: owner.name,
      },
      message: 'Compared latency against the last deploy.',
    });
  });

  it('enforces valid status transitions and preserves resolution timestamps', async () => {
    const incident = await Incident.create({
      serviceId: service._id,
      title: 'Database timeout reports',
      source: 'manual',
      status: 'open',
      isActive: true,
    });
    await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ status: 'investigating' })
      .expect(200);

    const resolved = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ status: 'resolved' })
      .expect(200);
    expect(resolved.body.data.incident.isActive).toBe(false);
    expect(resolved.body.data.incident.resolvedAt).toBeTruthy();
    expect(resolved.body.data.incident.downtimeMs).toBeGreaterThanOrEqual(0);

    const invalid = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ status: 'open' })
      .expect(400);
    expect(invalid.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('correlates deployments inclusively within 24 hours before first failure only', async () => {
    const startedAt = new Date('2026-03-01T12:00:00.000Z');
    const incident = await Incident.create({
      serviceId: service._id,
      title: 'Automatic outage',
      source: 'auto',
      status: 'open',
      isActive: true,
      startedAt,
    });
    const deployments = [
      ['at-window-start', new Date(startedAt.getTime() - 24 * 60 * 60 * 1000)],
      ['at-first-failure', startedAt],
      [
        'outside-window',
        new Date(startedAt.getTime() - 24 * 60 * 60 * 1000 - 1),
      ],
      ['after-first-failure', new Date(startedAt.getTime() + 1)],
    ];
    await Deployment.create(
      deployments.map(([version, deployedAt]) => ({
        serviceId: service._id,
        deployedBy: owner._id,
        version,
        deployedAt,
      })),
    );

    const response = await request(app)
      .get(`/api/incidents/${incident._id}`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(
      response.body.data.recentDeployments.map(
        (deployment) => deployment.version,
      ),
    ).toEqual(['at-first-failure', 'at-window-start']);
    expect(response.body.data.correlationWindow.hours).toBe(24);
  });
});
