import mongoose from 'mongoose';
import Deployment from '../models/Deployment.js';
import HealthCheck from '../models/HealthCheck.js';
import Incident from '../models/Incident.js';
import Service from '../models/Service.js';
import { HealthUrlError, resolveSafeHealthUrl } from '../utils/ssrf.js';

export class ServiceRequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function requireObjectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    throw new ServiceRequestError(
      400,
      'INVALID_ID',
      'The resource ID is invalid.',
    );
  }
}

async function normalizeHealthUrl(value) {
  try {
    const target = await resolveSafeHealthUrl(value);
    return target.url.href;
  } catch (error) {
    if (error instanceof HealthUrlError) {
      throw new ServiceRequestError(400, error.code, error.message);
    }
    throw error;
  }
}

export async function createService(ownerId, input) {
  const healthUrl = await normalizeHealthUrl(input.healthUrl);
  try {
    return await Service.create({ ...input, healthUrl, ownerId });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ServiceRequestError(
        409,
        'SERVICE_ALREADY_EXISTS',
        'A service with this name and environment already exists.',
      );
    }
    throw error;
  }
}

export async function findOwnedService(ownerId, serviceId) {
  requireObjectId(serviceId);
  const service = await Service.findOne({ _id: serviceId, ownerId });
  if (!service) {
    throw new ServiceRequestError(
      404,
      'SERVICE_NOT_FOUND',
      'Service was not found.',
    );
  }
  return service;
}

export async function updateService(service, input) {
  const updates = { ...input };
  if (updates.healthUrl !== undefined) {
    updates.healthUrl = await normalizeHealthUrl(updates.healthUrl);
  }

  const healthUrlChanged =
    updates.healthUrl !== undefined && updates.healthUrl !== service.healthUrl;
  Object.assign(service, updates);
  if (healthUrlChanged) {
    service.status = 'unknown';
    service.consecutiveFailures = 0;
    service.consecutiveSuccesses = 0;
    service.firstFailureAt = null;
    service.lastCheckedAt = null;
    service.lastResponseMs = null;
  }

  try {
    return await service.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new ServiceRequestError(
        409,
        'SERVICE_ALREADY_EXISTS',
        'A service with this name and environment already exists.',
      );
    }
    throw error;
  }
}

export async function deleteService(service) {
  await Promise.all([
    Deployment.deleteMany({ serviceId: service._id }),
    HealthCheck.deleteMany({ serviceId: service._id }),
    Incident.deleteMany({ serviceId: service._id }),
  ]);
  await service.deleteOne();
}
