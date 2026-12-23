import Incident from '../models/Incident.js';
import Deployment from '../models/Deployment.js';
import Service from '../models/Service.js';
import {
  addIncidentNote,
  createManualIncident,
  findOwnedIncident,
  getIncidentContext,
  IncidentRequestError,
  incidentDowntimeMs,
  listOwnedIncidents,
  updateIncident,
} from '../services/incidentService.js';
import { incidentListSchema } from '../validators/incidents.js';

function sendIncidentError(error, res) {
  if (!(error instanceof IncidentRequestError)) return false;
  res.status(error.status).json({
    error: {
      code: error.code,
      message: error.message,
      details: [],
    },
  });
  return true;
}

function sendValidationError(result, res) {
  if (result.success) return false;
  res.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      details: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    },
  });
  return true;
}

export async function listIncidents(req, res) {
  const parsed = incidentListSchema.safeParse(req.query);
  if (sendValidationError(parsed, res)) return;
  try {
    const result = await listOwnedIncidents(req.user._id, parsed.data);
    return res.status(200).json({ data: result });
  } catch (error) {
    if (sendIncidentError(error, res)) return;
    throw error;
  }
}

export async function createIncident(req, res) {
  try {
    const incident = await createManualIncident(
      req.user._id,
      req.validatedBody,
    );
    return res.status(201).json({ data: { incident } });
  } catch (error) {
    if (sendIncidentError(error, res)) return;
    throw error;
  }
}

export async function getIncident(req, res) {
  try {
    const { incident, service } = await findOwnedIncident(
      req.user._id,
      req.params.id,
    );
    const context = await getIncidentContext(incident);
    return res.status(200).json({
      data: {
        incident: {
          ...incident.toObject(),
          downtimeMs: incidentDowntimeMs(incident),
        },
        service,
        ...context,
      },
    });
  } catch (error) {
    if (sendIncidentError(error, res)) return;
    throw error;
  }
}

export async function updateIncidentController(req, res) {
  try {
    const { incident } = await findOwnedIncident(req.user._id, req.params.id);
    const updated = await updateIncident(incident, req.validatedBody);
    return res.status(200).json({
      data: {
        incident: {
          ...updated.toObject(),
          downtimeMs: incidentDowntimeMs(updated),
        },
      },
    });
  } catch (error) {
    if (sendIncidentError(error, res)) return;
    throw error;
  }
}

export async function addIncidentNoteController(req, res) {
  try {
    const { incident } = await findOwnedIncident(req.user._id, req.params.id);
    const updated = await addIncidentNote(
      incident,
      req.user._id,
      req.validatedBody.message,
    );
    await updated.populate('notes.authorId', 'name');
    return res.status(201).json({
      data: {
        note: updated.notes.at(-1),
      },
    });
  } catch (error) {
    if (sendIncidentError(error, res)) return;
    throw error;
  }
}

export async function getStats(req, res) {
  const services = await Service.find({ ownerId: req.user._id })
    .select('_id')
    .lean();
  const serviceIds = services.map((service) => service._id);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [serviceStatusCounts, activeIncidents, recentDeployments, resolution] =
    await Promise.all([
      Service.aggregate([
        { $match: { ownerId: req.user._id } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Incident.countDocuments({
        serviceId: { $in: serviceIds },
        isActive: true,
      }),
      Deployment.countDocuments({
        serviceId: { $in: serviceIds },
        deployedAt: { $gte: sevenDaysAgo },
      }),
      Incident.aggregate([
        {
          $match: {
            serviceId: { $in: serviceIds },
            status: 'resolved',
            resolvedAt: { $ne: null },
          },
        },
        {
          $project: {
            duration: { $subtract: ['$resolvedAt', '$startedAt'] },
          },
        },
        { $group: { _id: null, averageMs: { $avg: '$duration' } } },
      ]),
    ]);

  const statuses = Object.fromEntries(
    serviceStatusCounts.map(({ _id, count }) => [_id, count]),
  );
  const totalServices = Object.values(statuses).reduce(
    (total, count) => total + count,
    0,
  );

  return res.status(200).json({
    data: {
      totalServices,
      healthyServices: statuses.healthy || 0,
      failingServices: statuses.failing || 0,
      downServices: statuses.down || 0,
      unknownServices: statuses.unknown || 0,
      activeIncidents,
      deploymentsLastSevenDays: recentDeployments,
      averageResolutionMs: resolution[0]?.averageMs ?? null,
    },
  });
}
