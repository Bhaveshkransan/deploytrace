import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import Deployment from '../src/models/Deployment.js';
import HealthCheck from '../src/models/HealthCheck.js';
import Incident from '../src/models/Incident.js';
import Service from '../src/models/Service.js';
import User from '../src/models/User.js';
import { monitorServiceOnce } from '../src/services/monitoringService.js';
import {
  clearTestCollections,
  connectToTestDatabase,
} from './helpers/testDatabase.js';

let service;
let owner;

const failure = {
  ok: false,
  statusCode: 503,
  responseMs: 40,
  error: 'HTTP_503',
};
const success = { ok: true, statusCode: 200, responseMs: 18, error: null };

beforeAll(() => connectToTestDatabase('deploytrace_monitoring_test'));
beforeEach(async () => {
  await clearTestCollections(User, Service, Deployment, HealthCheck, Incident);
  owner = await User.create({
    name: 'Monitoring Owner',
    email: 'monitor-owner@example.test',
    passwordHash: 'test-hash',
  });
  service = await Service.create({
    ownerId: owner._id,
    name: 'Catalog API',
    environment: 'staging',
    healthUrl: 'https://catalog.example.test/health',
  });
});
afterAll(async () => {
  await mongoose.disconnect();
});

describe('monitoring persistence', () => {
  it('creates exactly one automatic incident after three failures and resolves after two successes', async () => {
    const firstFailureAt = new Date('2026-01-01T00:00:00.000Z');
    const checkEndpoint = async () => failure;
    for (let count = 0; count < 4; count += 1) {
      await monitorServiceOnce(service._id, {
        checkEndpoint,
        now: () => new Date(firstFailureAt.getTime() + count * 1000),
      });
    }

    const activeIncidents = await Incident.find({
      serviceId: service._id,
      isActive: true,
    });
    expect(activeIncidents).toHaveLength(1);
    expect(activeIncidents[0]).toMatchObject({
      source: 'auto',
      status: 'open',
      title: 'Service unavailable: Catalog API',
      failureReason: 'HTTP_503',
    });
    expect(activeIncidents[0].startedAt).toEqual(firstFailureAt);
    expect(await HealthCheck.countDocuments({ serviceId: service._id })).toBe(
      4,
    );
    expect((await Service.findById(service._id)).status).toBe('down');

    await monitorServiceOnce(service._id, {
      checkEndpoint: async () => success,
      now: () => new Date(firstFailureAt.getTime() + 5000),
    });
    expect((await Incident.findById(activeIncidents[0]._id)).isActive).toBe(
      true,
    );
    expect((await Service.findById(service._id)).status).toBe('failing');

    await monitorServiceOnce(service._id, {
      checkEndpoint: async () => success,
      now: () => new Date(firstFailureAt.getTime() + 6000),
    });
    const resolved = await Incident.findById(activeIncidents[0]._id);
    expect(resolved.status).toBe('resolved');
    expect(resolved.isActive).toBe(false);
    expect(resolved.resolvedAt).toEqual(
      new Date(firstFailureAt.getTime() + 6000),
    );
    expect((await Service.findById(service._id)).status).toBe('healthy');
  });

  it('keeps manual incidents active while still updating service health', async () => {
    const manual = await Incident.create({
      serviceId: service._id,
      title: 'Planned maintenance',
      severity: 'low',
      status: 'investigating',
      source: 'manual',
      isActive: true,
      startedAt: new Date(),
    });
    await monitorServiceOnce(service._id, {
      checkEndpoint: async () => success,
    });

    const unchangedIncident = await Incident.findById(manual._id);
    expect(unchangedIncident.isActive).toBe(true);
    expect(unchangedIncident.status).toBe('investigating');
    expect((await Service.findById(service._id)).status).toBe('healthy');
  });

  it('resets recovery successes if a failure occurs before resolution', async () => {
    const checkedAt = new Date('2026-01-02T00:00:00.000Z');
    const sequence = [
      failure,
      failure,
      failure,
      success,
      failure,
      success,
      success,
    ];
    for (let index = 0; index < sequence.length; index += 1) {
      await monitorServiceOnce(service._id, {
        checkEndpoint: async () => sequence[index],
        now: () => new Date(checkedAt.getTime() + index * 1000),
      });
    }
    const incident = await Incident.findOne({ serviceId: service._id });
    expect(incident.isActive).toBe(false);
    expect(incident.resolvedAt).toEqual(new Date(checkedAt.getTime() + 6000));
  });
});
