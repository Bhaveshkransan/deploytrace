import Incident from '../models/Incident.js';
import HealthCheck from '../models/HealthCheck.js';
import Service from '../models/Service.js';
import { parseEnvironment } from '../config/env.js';
import { checkHealthEndpoint } from '../utils/ssrf.js';
import { transitionServiceState } from '../utils/monitoringState.js';

function normalizeCheckResult(result) {
  const ok = result?.ok === true;
  const statusCode =
    Number.isInteger(result?.statusCode) &&
    result.statusCode >= 100 &&
    result.statusCode <= 599
      ? result.statusCode
      : null;
  const responseMs =
    Number.isFinite(result?.responseMs) && result.responseMs >= 0
      ? result.responseMs
      : 0;
  const error = ok
    ? null
    : /^(TIMEOUT|NETWORK_ERROR|DNS_FAILED|DNS_TIMEOUT|BLOCKED_HEALTH_URL|INVALID_HEALTH_URL|HTTP_[1-5]\d{2})$/.test(
          result?.error || '',
        )
      ? result.error
      : 'CHECK_FAILED';

  return { ok, statusCode, responseMs, error };
}

async function createAutomaticIncident(service, check, startedAt) {
  try {
    await Incident.create({
      serviceId: service._id,
      title: `Service unavailable: ${service.name}`,
      severity: 'high',
      status: 'open',
      source: 'auto',
      isActive: true,
      failureReason: check.error || 'CHECK_FAILED',
      startedAt,
    });
  } catch (error) {
    if (error?.code === 11000) return;
    throw error;
  }
}

export async function monitorServiceOnce(
  serviceId,
  { checkEndpoint = checkHealthEndpoint, now = () => new Date() } = {},
) {
  const initialService = await Service.findById(serviceId);
  if (!initialService) return null;

  const config = parseEnvironment();
  let check;
  try {
    check = normalizeCheckResult(
      await checkEndpoint(initialService.healthUrl, {
        timeoutMs: config.MONITORING_TIMEOUT_MS,
      }),
    );
  } catch {
    check = {
      ok: false,
      statusCode: null,
      responseMs: config.MONITORING_TIMEOUT_MS,
      error: 'CHECK_FAILED',
    };
  }

  const service = await Service.findById(serviceId);
  if (!service || service.healthUrl !== initialService.healthUrl)
    return service;

  const checkedAt = now();
  const activeIncident = await Incident.findOne({
    serviceId: service._id,
    isActive: true,
  })
    .select('_id source isActive')
    .lean();
  const transition = transitionServiceState(
    service,
    check,
    activeIncident,
    checkedAt,
  );

  await HealthCheck.create({
    serviceId: service._id,
    ...check,
    checkedAt,
  });
  Object.assign(service, transition.serviceUpdate);
  await service.save();

  if (transition.openAutomaticIncident) {
    await createAutomaticIncident(
      service,
      check,
      transition.serviceUpdate.firstFailureAt,
    );
  } else if (transition.resolveAutomaticIncident && activeIncident) {
    await Incident.updateOne(
      { _id: activeIncident._id, isActive: true, source: 'auto' },
      {
        $set: {
          status: 'resolved',
          resolvedAt: checkedAt,
          isActive: false,
        },
      },
    );
  }

  return service;
}
