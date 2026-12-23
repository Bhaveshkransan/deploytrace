import { describe, expect, it } from 'vitest';
import { transitionServiceState } from '../src/utils/monitoringState.js';

const checkedAt = new Date('2026-01-01T00:00:00.000Z');
const healthyCheck = { ok: true, statusCode: 200, responseMs: 20 };
const failedCheck = {
  ok: false,
  statusCode: 503,
  responseMs: 25,
  error: 'HTTP_503',
};

function initialService(overrides = {}) {
  return {
    status: 'unknown',
    consecutiveFailures: 0,
    consecutiveSuccesses: 0,
    firstFailureAt: null,
    ...overrides,
  };
}

describe('monitoring state transitions', () => {
  it('marks the first two failures as failing and opens once on failure three', () => {
    const first = transitionServiceState(
      initialService(),
      failedCheck,
      null,
      checkedAt,
    );
    expect(first.serviceUpdate.status).toBe('failing');
    expect(first.openAutomaticIncident).toBe(false);
    expect(first.serviceUpdate.firstFailureAt).toBe(checkedAt);

    const second = transitionServiceState(
      { ...initialService(), ...first.serviceUpdate },
      failedCheck,
      null,
      checkedAt,
    );
    expect(second.serviceUpdate.status).toBe('failing');
    expect(second.openAutomaticIncident).toBe(false);

    const third = transitionServiceState(
      { ...initialService(), ...second.serviceUpdate },
      failedCheck,
      null,
      checkedAt,
    );
    expect(third.serviceUpdate.status).toBe('down');
    expect(third.openAutomaticIncident).toBe(true);

    const later = transitionServiceState(
      { ...initialService(), ...third.serviceUpdate },
      failedCheck,
      { source: 'auto', isActive: true },
      checkedAt,
    );
    expect(later.openAutomaticIncident).toBe(false);
  });

  it('resets transient failure state after a successful check', () => {
    const transition = transitionServiceState(
      initialService({
        status: 'failing',
        consecutiveFailures: 2,
        firstFailureAt: checkedAt,
      }),
      healthyCheck,
      null,
      new Date(checkedAt.getTime() + 1000),
    );

    expect(transition.serviceUpdate).toMatchObject({
      status: 'healthy',
      consecutiveFailures: 0,
      consecutiveSuccesses: 1,
      firstFailureAt: null,
    });
    expect(transition.resolveAutomaticIncident).toBe(false);
  });

  it('requires two consecutive successes to resolve an automatic incident', () => {
    const autoIncident = { source: 'auto', isActive: true };
    const state = initialService({
      status: 'down',
      consecutiveFailures: 3,
      firstFailureAt: checkedAt,
    });
    const first = transitionServiceState(
      state,
      healthyCheck,
      autoIncident,
      checkedAt,
    );
    expect(first.serviceUpdate.status).toBe('failing');
    expect(first.resolveAutomaticIncident).toBe(false);

    const second = transitionServiceState(
      { ...state, ...first.serviceUpdate },
      healthyCheck,
      autoIncident,
      new Date(checkedAt.getTime() + 1000),
    );
    expect(second.serviceUpdate.status).toBe('healthy');
    expect(second.serviceUpdate.firstFailureAt).toBeNull();
    expect(second.resolveAutomaticIncident).toBe(true);
  });

  it('resets recovery progress after another failure', () => {
    const autoIncident = { source: 'auto', isActive: true };
    const state = initialService({
      status: 'down',
      consecutiveFailures: 3,
      firstFailureAt: checkedAt,
    });
    const firstSuccess = transitionServiceState(
      state,
      healthyCheck,
      autoIncident,
      checkedAt,
    );
    const failure = transitionServiceState(
      { ...state, ...firstSuccess.serviceUpdate },
      failedCheck,
      autoIncident,
      checkedAt,
    );

    expect(failure.serviceUpdate.consecutiveSuccesses).toBe(0);
    expect(failure.serviceUpdate.consecutiveFailures).toBe(1);
    expect(failure.resolveAutomaticIncident).toBe(false);
  });

  it('does not automatically resolve manual incidents', () => {
    const transition = transitionServiceState(
      initialService({ status: 'down', consecutiveFailures: 3 }),
      healthyCheck,
      { source: 'manual', isActive: true },
      checkedAt,
    );
    expect(transition.serviceUpdate.status).toBe('healthy');
    expect(transition.resolveAutomaticIncident).toBe(false);
  });
});
