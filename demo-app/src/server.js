import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';

function readConfig(environment = process.env) {
  const port = Number(environment.DEMO_PORT || 5001);
  const healthStatus = environment.DEMO_HEALTH_STATUS || 'healthy';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DEMO_PORT must be an integer between 1 and 65535.');
  }
  if (!['healthy', 'unhealthy'].includes(healthStatus)) {
    throw new Error('DEMO_HEALTH_STATUS must be healthy or unhealthy.');
  }

  return { port, healthStatus };
}

export function createDemoServer({ healthStatus = 'healthy' } = {}) {
  if (!['healthy', 'unhealthy'].includes(healthStatus)) {
    throw new TypeError('Health status must be healthy or unhealthy.');
  }

  return createServer((request, response) => {
    const url = new URL(request.url || '/', `http://${HOST}`);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (request.method === 'GET' && url.pathname === '/health') {
      const healthy = healthStatus === 'healthy';
      response.writeHead(healthy ? 200 : 503);
      response.end(
        JSON.stringify({
          data: {
            status: healthy ? 'ok' : 'degraded',
            service: 'deploytrace-demo-service',
            timestamp: new Date().toISOString(),
          },
        }),
      );
      return;
    }

    if (request.method === 'GET' && url.pathname === '/') {
      response.writeHead(200);
      response.end(
        JSON.stringify({
          data: {
            service: 'deploytrace-demo-service',
            description: 'Local target for DeployTrace health monitoring.',
            healthEndpoint: '/health',
          },
        }),
      );
      return;
    }

    response.writeHead(404);
    response.end(
      JSON.stringify({
        error: {
          code: 'NOT_FOUND',
          message: 'Demo endpoint was not found.',
          details: [],
        },
      }),
    );
  });
}

export async function startDemoServer(environment = process.env) {
  const { port, healthStatus } = readConfig(environment);
  const server = createDemoServer({ healthStatus });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, resolve);
  });

  console.info(
    `DeployTrace demo service listening on http://${HOST}:${port} (${healthStatus}).`,
  );

  let stopping = false;
  const shutdown = (signal) => {
    if (stopping) return;
    stopping = true;
    console.info(`Received ${signal}; stopping demo service.`);
    server.close((error) => {
      if (error) {
        console.error('Demo service shutdown failed.');
        process.exitCode = 1;
      }
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    await startDemoServer();
  } catch {
    console.error('Demo service failed to start. Check its local settings.');
    process.exitCode = 1;
  }
}
