import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createDemoServer } from '../src/server.js';

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

describe('DeployTrace demo service', () => {
  let healthyServer;
  let unhealthyServer;
  let healthyUrl;
  let unhealthyUrl;

  before(async () => {
    healthyServer = createDemoServer({ healthStatus: 'healthy' });
    unhealthyServer = createDemoServer({ healthStatus: 'unhealthy' });
    healthyUrl = await listen(healthyServer);
    unhealthyUrl = await listen(unhealthyServer);
  });

  after(async () => {
    await Promise.all(
      [healthyServer, unhealthyServer].map(
        (server) =>
          new Promise((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve())),
          ),
      ),
    );
  });

  it('reports a valid healthy response and binds tests to loopback', async () => {
    assert.equal(healthyServer.address().address, '127.0.0.1');
    const response = await fetch(`${healthyUrl}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.service, 'deploytrace-demo-service');
    assert.equal(Number.isNaN(Date.parse(body.data.timestamp)), false);
  });

  it('returns a failing health status without restarting the server', async () => {
    const response = await fetch(`${unhealthyUrl}/health`);

    assert.equal(response.status, 503);
    assert.equal((await response.json()).data.status, 'degraded');
  });

  it('returns a structured 404 for unknown paths', async () => {
    const response = await fetch(`${healthyUrl}/missing`);

    assert.equal(response.status, 404);
    assert.equal((await response.json()).error.code, 'NOT_FOUND');
  });
});
