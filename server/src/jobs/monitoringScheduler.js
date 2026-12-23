import Service from '../models/Service.js';
import { parseEnvironment } from '../config/env.js';
import { monitorServiceOnce } from '../services/monitoringService.js';

export async function runMonitoringRound({
  serviceIds,
  getServiceIds = () => Service.distinct('_id'),
  concurrency = parseEnvironment().MONITORING_CONCURRENCY,
  checkService = monitorServiceOnce,
  onServiceError = () =>
    console.error('A service health check could not be recorded.'),
} = {}) {
  const ids = serviceIds || (await getServiceIds());
  let nextIndex = 0;
  let failed = 0;
  const workerCount = Math.min(concurrency, ids.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < ids.length) {
      const currentIndex = nextIndex++;
      try {
        await checkService(ids[currentIndex]);
      } catch {
        failed += 1;
        onServiceError();
      }
    }
  });

  await Promise.all(workers);
  return { checked: ids.length, failed };
}

export function startMonitoringScheduler({
  intervalMs = parseEnvironment().MONITORING_INTERVAL_MS,
  runRound = () => runMonitoringRound(),
} = {}) {
  let stopped = false;
  let timer;
  let activeRound;

  const run = () => {
    if (stopped) return;
    activeRound = Promise.resolve()
      .then(runRound)
      .catch(() => {
        console.error('Monitoring round failed.');
      })
      .finally(() => {
        activeRound = undefined;
        if (!stopped) timer = setTimeout(run, intervalMs);
      });
  };

  run();

  return {
    async stop() {
      stopped = true;
      clearTimeout(timer);
      if (activeRound) await activeRound;
    },
  };
}
