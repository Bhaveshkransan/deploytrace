export function transitionServiceState(
  service,
  check,
  activeIncident,
  checkedAt,
) {
  if (typeof check?.ok !== 'boolean') {
    throw new TypeError('A monitoring check must include a boolean result.');
  }

  const active = activeIncident?.isActive === true;
  const activeAutomatic = active && activeIncident.source === 'auto';
  const responseTime =
    Number.isFinite(check.responseMs) && check.responseMs >= 0
      ? check.responseMs
      : null;
  const serviceUpdate = {
    lastCheckedAt: checkedAt,
    lastResponseMs: responseTime,
  };

  if (!check.ok) {
    const consecutiveFailures = (service.consecutiveFailures || 0) + 1;
    serviceUpdate.consecutiveFailures = consecutiveFailures;
    serviceUpdate.consecutiveSuccesses = 0;
    serviceUpdate.firstFailureAt = service.firstFailureAt || checkedAt;
    serviceUpdate.status = consecutiveFailures >= 3 ? 'down' : 'failing';

    return {
      serviceUpdate,
      openAutomaticIncident: consecutiveFailures >= 3 && !active,
      resolveAutomaticIncident: false,
    };
  }

  const consecutiveSuccesses = (service.consecutiveSuccesses || 0) + 1;
  serviceUpdate.consecutiveFailures = 0;
  serviceUpdate.consecutiveSuccesses = consecutiveSuccesses;

  if (activeAutomatic && consecutiveSuccesses < 2) {
    serviceUpdate.status = 'failing';
    serviceUpdate.firstFailureAt = service.firstFailureAt;
    return {
      serviceUpdate,
      openAutomaticIncident: false,
      resolveAutomaticIncident: false,
    };
  }

  serviceUpdate.status = 'healthy';
  serviceUpdate.firstFailureAt = null;
  return {
    serviceUpdate,
    openAutomaticIncident: false,
    resolveAutomaticIncident: activeAutomatic && consecutiveSuccesses >= 2,
  };
}
