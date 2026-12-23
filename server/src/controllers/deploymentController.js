import Deployment from '../models/Deployment.js';
import {
  findOwnedService,
  ServiceRequestError,
} from '../services/serviceService.js';
import { paginationSchema } from '../validators/services.js';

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
      message: 'Request validation failed.',
      details: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    },
  });
  return true;
}

export async function listDeployments(req, res) {
  try {
    const service = await findOwnedService(req.user._id, req.params.serviceId);
    const parsed = paginationSchema.safeParse(req.query);
    if (sendValidationError(parsed, res)) return;

    const { page, limit } = parsed.data;
    const filter = { serviceId: service._id };
    const [deployments, total] = await Promise.all([
      Deployment.find(filter)
        .sort({ deployedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Deployment.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: {
        deployments,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}

export async function createDeployment(req, res) {
  try {
    const service = await findOwnedService(req.user._id, req.params.serviceId);
    const deployment = await Deployment.create({
      ...req.validatedBody,
      deployedAt: req.validatedBody.deployedAt
        ? new Date(req.validatedBody.deployedAt)
        : new Date(),
      serviceId: service._id,
      deployedBy: req.user._id,
    });
    return res.status(201).json({ data: { deployment } });
  } catch (error) {
    if (sendServiceError(error, res)) return;
    throw error;
  }
}
