import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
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

vi.mock('../src/utils/ssrf.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    resolveSafeHealthUrl: vi.fn(async (value) => {
      const url = new URL(value);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        throw new actual.HealthUrlError(
          'INVALID_HEALTH_URL',
          'Health URL must be a public HTTP or HTTPS endpoint.',
        );
      }
      return { url, address: '93.184.216.34', family: 4 };
    }),
  };
});

const origin = 'http://localhost:5173';
const app = createApp({ clientUrl: origin });
const serviceInput = {
  name: 'Payments API',
  environment: 'staging',
  healthUrl: 'https://status.example.test/health',
};

let owner;
let otherUser;
let ownerCookie;
let otherCookie;

function createCookie(user) {
  const token = createSessionToken(user._id);
  return `deploytrace_session=${token}`;
}

beforeAll(() => connectToTestDatabase('deploytrace_services_test'));
beforeEach(async () => {
  await clearTestCollections(User, Service, HealthCheck, Deployment, Incident);
  owner = await User.create({
    name: 'Service Owner',
    email: 'owner@example.test',
    passwordHash: 'test-hash',
  });
  otherUser = await User.create({
    name: 'Other Owner',
    email: 'other@example.test',
    passwordHash: 'test-hash',
  });
  ownerCookie = createCookie(owner);
  otherCookie = createCookie(otherUser);
});
afterAll(async () => {
  await mongoose.disconnect();
});

describe('service management', () => {
  it('requires authentication and creates services with initial monitoring state', async () => {
    await request(app).get('/api/services').expect(401);

    const response = await request(app)
      .post('/api/services')
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send(serviceInput)
      .expect(201);

    expect(response.body.data.service).toMatchObject({
      name: serviceInput.name,
      environment: 'staging',
      status: 'unknown',
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      ownerId: String(owner._id),
    });
  });

  it('enforces unique owner, name and environment combinations', async () => {
    await request(app)
      .post('/api/services')
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send(serviceInput)
      .expect(201);

    const duplicate = await request(app)
      .post('/api/services')
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send(serviceInput)
      .expect(409);
    expect(duplicate.body.error.code).toBe('SERVICE_ALREADY_EXISTS');
  });

  it('rejects malformed or unsupported health URLs before persistence', async () => {
    const invalid = await request(app)
      .post('/api/services')
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ ...serviceInput, healthUrl: 'not-a-url' })
      .expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const unsupported = await request(app)
      .post('/api/services')
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ ...serviceInput, healthUrl: 'ftp://status.example.test/health' })
      .expect(400);
    expect(unsupported.body.error.code).toBe('INVALID_HEALTH_URL');
  });

  it('lists bounded, paginated services for the authenticated owner only', async () => {
    await Service.create([
      { ...serviceInput, ownerId: owner._id },
      { ...serviceInput, name: 'Orders API', ownerId: owner._id },
      { ...serviceInput, ownerId: otherUser._id },
    ]);

    const response = await request(app)
      .get('/api/services?page=1&limit=1')
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(response.body.data.services).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it('updates health URLs and resets monitoring state when the URL changes', async () => {
    const service = await Service.create({
      ...serviceInput,
      ownerId: owner._id,
      status: 'down',
      consecutiveFailures: 3,
      consecutiveSuccesses: 1,
      firstFailureAt: new Date(),
      lastCheckedAt: new Date(),
      lastResponseMs: 1200,
    });

    const response = await request(app)
      .patch(`/api/services/${service._id}`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .send({ healthUrl: 'https://new-status.example.test/health' })
      .expect(200);

    expect(response.body.data.service).toMatchObject({
      healthUrl: 'https://new-status.example.test/health',
      status: 'unknown',
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      firstFailureAt: null,
      lastCheckedAt: null,
      lastResponseMs: null,
    });
  });

  it('prevents cross-user reads and updates and validates identifiers', async () => {
    const service = await Service.create({
      ...serviceInput,
      ownerId: owner._id,
    });

    await request(app)
      .get(`/api/services/${service._id}`)
      .set('Cookie', otherCookie)
      .expect(404);
    await request(app)
      .patch(`/api/services/${service._id}`)
      .set('Origin', origin)
      .set('Cookie', otherCookie)
      .send({ name: 'Stolen Service' })
      .expect(404);
    const invalid = await request(app)
      .get('/api/services/not-an-id')
      .set('Cookie', ownerCookie)
      .expect(400);
    expect(invalid.body.error.code).toBe('INVALID_ID');
  });

  it('returns only the owner service checks and deletes their service history', async () => {
    const service = await Service.create({
      ...serviceInput,
      ownerId: owner._id,
    });
    const otherService = await Service.create({
      ...serviceInput,
      name: 'Other API',
      ownerId: otherUser._id,
    });
    const ownedCheck = await HealthCheck.create({
      serviceId: service._id,
      ok: true,
      statusCode: 200,
      responseMs: 24,
    });
    await HealthCheck.create({
      serviceId: otherService._id,
      ok: false,
      statusCode: 503,
      responseMs: 40,
      error: 'HTTP_503',
    });
    await Deployment.create({
      serviceId: service._id,
      deployedBy: owner._id,
      version: 'v1',
    });
    await Incident.create({
      serviceId: service._id,
      title: 'Active test incident',
      source: 'manual',
      status: 'open',
      isActive: true,
    });

    const checks = await request(app)
      .get(`/api/services/${service._id}/checks`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(checks.body.data.checks.map((check) => check._id)).toContain(
      String(ownedCheck._id),
    );
    expect(checks.body.data.checks).toHaveLength(1);

    await request(app)
      .delete(`/api/services/${service._id}`)
      .set('Origin', origin)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(await HealthCheck.countDocuments({ serviceId: service._id })).toBe(
      0,
    );
    expect(await Deployment.countDocuments({ serviceId: service._id })).toBe(0);
    expect(await Incident.countDocuments({ serviceId: service._id })).toBe(0);
    expect(await Service.exists({ _id: service._id })).toBeNull();
  });
});
