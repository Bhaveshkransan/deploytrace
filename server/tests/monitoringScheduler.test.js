import { describe, expect, it, vi } from 'vitest';
import {
  runMonitoringRound,
  startMonitoringScheduler,
} from '../src/jobs/monitoringScheduler.js';

function deferred() {
  let resolve;
  const promise = new Promise((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

describe('monitoring scheduler', () => {
  it('limits concurrent service work and continues after one failure', async () => {
    let active = 0;
    let maximumActive = 0;
    const reportError = vi.fn();
    const result = await runMonitoringRound({
      serviceIds: ['one', 'two', 'three', 'four', 'five'],
      concurrency: 2,
      onServiceError: reportError,
      checkService: async (serviceId) => {
        active += 1;
        maximumActive = Math.max(maximumActive, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        if (serviceId === 'three') throw new Error('test failure');
      },
    });

    expect(result).toEqual({ checked: 5, failed: 1 });
    expect(maximumActive).toBe(2);
    expect(reportError).toHaveBeenCalledOnce();
  });

  it('does not overlap rounds and stops cleanly after the current round', async () => {
    const firstRound = deferred();
    let active = 0;
    let maximumActive = 0;
    const runRound = vi.fn(async () => {
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      if (runRound.mock.calls.length === 1) await firstRound.promise;
      active -= 1;
    });
    const scheduler = startMonitoringScheduler({ intervalMs: 10, runRound });

    await vi.waitFor(() => expect(runRound).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(runRound).toHaveBeenCalledTimes(1);

    firstRound.resolve();
    await runRound.mock.results[0].value;
    await scheduler.stop();

    expect(maximumActive).toBe(1);
    expect(runRound).toHaveBeenCalledOnce();
  });
});
