import mongoose from 'mongoose';
import Deployment from '../models/Deployment.js';
import Incident from '../models/Incident.js';
import Service from '../models/Service.js';

const CORRELATION_WINDOW_MS = 24 * 60 * 60 * 1000;

export class IncidentRequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function transitionIncidentStatus(incident, nextStatus, resolvedAt) {
  const allowedTransitions = {
    open: ['investigating', 'resolved'],
    investigating: ['open', 'resolved'],
    resolved: [],
  };
  if (nextStatus === incident.status) {
    return {
      status: incident.status,
      isActive: incident.isActive,
      resolvedAt: incident.resolvedAt,
    };
  }
  if (!allowedTransitions[incident.status]?.includes(nextStatus)) {
    throw new IncidentRequestError(
      400,
      'INVALID_STATUS_TRANSITION',
      'The requested incident status transition is not allowed.',
    );
  }
  if (nextStatus === 'resolved') {
    return { status: 'resolved', isActive: false, resolvedAt };
  }
  return { status: nextStatus, isActive: true, resolvedAt: null };
}

export async function listOwnedIncidents(ownerId, filters) {
  const services = await Service.find({ ownerId }).select('_id').lean();
  const serviceIds = services.map((service) => service._id);

  if (filters.serviceId) {
    if (!mongoose.isObjectIdOrHexString(filters.serviceId)) {
      throw new IncidentRequestError(
        400,
        'INVALID_ID',
        'The service ID is invalid.',
      );
    }
    const isOwned = serviceIds.some(
      (serviceId) => String(serviceId) === filters.serviceId,
    );
    if (!isOwned) {
      throw new IncidentRequestError(
        404,
        'SERVICE_NOT_FOUND',
        'Service was not found.',
      );
    }
  }

  const filter = { serviceId: { $in: serviceIds } };
  if (filters.status) filter.status = filters.status;
  if (filters.severity) filter.severity = filters.severity;
  if (filters.serviceId) filter.serviceId = filters.serviceId;

  const skip = (filters.page - 1) * filters.limit;
  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(filters.limit)
      .populate('serviceId', 'name environment status')
      .lean(),
    Incident.countDocuments(filter),
  ]);
  const now = new Date();

  return {
    incidents: incidents.map((incident) => ({
      ...incident,
      downtimeMs: Math.max(
        0,
        (incident.resolvedAt || now).getTime() - incident.startedAt.getTime(),
      ),
    })),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function findOwnedIncident(ownerId, incidentId) {
  if (!mongoose.isObjectIdOrHexString(incidentId)) {
    throw new IncidentRequestError(
      400,
      'INVALID_ID',
      'The incident ID is invalid.',
    );
  }
  const incident = await Incident.findById(incidentId).populate(
    'notes.authorId',
    'name',
  );
  if (!incident) {
    throw new IncidentRequestError(
      404,
      'INCIDENT_NOT_FOUND',
      'Incident was not found.',
    );
  }
  const service = await Service.findOne({
    _id: incident.serviceId,
    ownerId,
  }).select('_id name environment status');
  if (!service) {
    throw new IncidentRequestError(
      404,
      'INCIDENT_NOT_FOUND',
      'Incident was not found.',
    );
  }
  return { incident, service };
}

export async function createManualIncident(ownerId, input) {
  const service = await Service.findOne({
    _id: input.serviceId,
    ownerId,
  }).select('_id');
  if (!service) {
    throw new IncidentRequestError(
      404,
      'SERVICE_NOT_FOUND',
      'Service was not found.',
    );
  }

  try {
    return await Incident.create({
      serviceId: service._id,
      title: input.title,
      severity: input.severity,
      failureReason: input.failureReason || null,
      source: 'manual',
      status: 'open',
      isActive: true,
      startedAt: input.startedAt ? new Date(input.startedAt) : new Date(),
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new IncidentRequestError(
        409,
        'ACTIVE_INCIDENT_EXISTS',
        'This service already has an active incident.',
      );
    }
    throw error;
  }
}

export async function updateIncident(incident, input, now = new Date()) {
  if (input.status) {
    Object.assign(
      incident,
      transitionIncidentStatus(incident, input.status, now),
    );
  }
  if (input.title !== undefined) incident.title = input.title;
  if (input.severity !== undefined) incident.severity = input.severity;
  return incident.save();
}

export async function addIncidentNote(incident, authorId, message) {
  incident.notes.push({ authorId, message });
  return incident.save();
}

export async function getIncidentContext(incident) {
  const startsAt = new Date(
    incident.startedAt.getTime() - CORRELATION_WINDOW_MS,
  );
  const deployments = await Deployment.find({
    serviceId: incident.serviceId,
    deployedAt: {
      $gte: startsAt,
      $lte: incident.startedAt,
    },
  })
    .sort({ deployedAt: -1, _id: -1 })
    .limit(100)
    .lean();

  return {
    recentDeployments: deployments,
    correlationWindow: {
      startsAt,
      endsAt: incident.startedAt,
      hours: 24,
    },
  };
}

export function incidentDowntimeMs(incident, now = new Date()) {
  return Math.max(
    0,
    (incident.resolvedAt || now).getTime() - incident.startedAt.getTime(),
  );
}
