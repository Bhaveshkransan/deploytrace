import HealthCheck from '../models/HealthCheck.js';
import Service from '../models/Service.js';
import {
  createService,
  deleteService,
  findOwnedService,
  ServiceRequestError,
  updateService,
} from '../services/serviceService.js';
import { checksQuerySchema, paginationSchema } from '../validators/services.js';

function sendServiceError(error, res) {
  if (!(error instanceof ServiceRequestError)) return false;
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
      message: 'Query validation failed.',
      details: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    },
  });
  return true;
}

export async function listServices(req, res) {
  const parsed = paginationSchema.safeParse(req.query);
  if (sendValidationError(parsed, res)) return;

  const { page, limit } = parsed.data;
  const filter = { ownerId: req.user._id };
  const [services, total] = await Promise.all([
    Service.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Service.countDocuments(filter),
  ]);
  return res.status(200).json({
    data: {
      services,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
}

export async function createServiceController(req, res) {
  try {
    const service = await createService(req.user._id, req.validatedBody);
    return res.status(201).json({ data: { service } });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}

export async function getService(req, res) {
  try {
    const service = await findOwnedService(req.user._id, req.params.id);
    return res.status(200).json({ data: { service } });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}

export async function updateServiceController(req, res) {
  try {
    const service = await findOwnedService(req.user._id, req.params.id);
    const updatedService = await updateService(service, req.validatedBody);
    return res.status(200).json({ data: { service: updatedService } });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}

export async function deleteServiceController(req, res) {
  try {
    const service = await findOwnedService(req.user._id, req.params.id);
    await deleteService(service);
    return res.status(200).json({ data: { deleted: true } });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}

export async function listServiceChecks(req, res) {
  try {
    const service = await findOwnedService(req.user._id, req.params.id);
    const parsed = checksQuerySchema.safeParse(req.query);
    if (sendValidationError(parsed, res)) return;

    const filter = { serviceId: service._id };
    if (parsed.data.before) {
      filter.checkedAt = { $lt: new Date(parsed.data.before) };
    }
    const checks = await HealthCheck.find(filter)
      .sort({ checkedAt: -1 })
      .limit(parsed.data.limit)
      .lean();
    return res.status(200).json({ data: { checks } });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}
