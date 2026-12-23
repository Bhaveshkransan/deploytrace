import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkHealthEndpoint,
  isPublicAddress,
  resolveSafeHealthUrl,
} from '../src/utils/ssrf.js';
import { parseEnvironment } from '../src/config/env.js';

const baseEnvironment = {
  PORT: '4000',
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/deploytrace-test',
  JWT_SECRET: 'test-secret-with-more-than-thirty-two-characters',
  CLIENT_URL: 'http://localhost:5173',
  ALLOW_PRIVATE_URLS: 'false',
  ENABLE_LOCAL_DEMO: 'false',
};
const servers = [];

function environment(overrides = {}) {
  return parseEnvironment({ ...baseEnvironment, ...overrides });
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise((resolve) => {
          server.close(resolve);
        }),
    ),
  );
});

describe('health URL SSRF protection', () => {
  it('allows global unicast addresses and blocks reserved IPv4 and IPv6 ranges', () => {
    expect(isPublicAddress('8.8.8.8')).toBe(true);
    for (const address of [
      '10.0.0.1',
      '127.0.0.1',
      '169.254.169.254',
      '192.0.2.1',
      '::1',
      'fe80::1',
      'fc00::1',
      '::ffff:127.0.0.1',
    ]) {
      expect(isPublicAddress(address)).toBe(false);
    }
  });

  it('rejects credentials, non-HTTP protocols, and loopback by default', async () => {
    await expect(
      resolveSafeHealthUrl('https://user:pass@example.com/health'),
    ).rejects.toMatchObject({ code: 'INVALID_HEALTH_URL' });
    await expect(
      resolveSafeHealthUrl('file:///etc/passwd'),
    ).rejects.toMatchObject({ code: 'INVALID_HEALTH_URL' });
    await expect(
      resolveSafeHealthUrl('http://127.0.0.1:5001/health', {
        environment: environment(),
      }),
    ).rejects.toMatchObject({ code: 'BLOCKED_HEALTH_URL' });
  });

  it('rejects a host if any DNS answer is private', async () => {
    await expect(
      resolveSafeHealthUrl('https://mixed.example/health', {
        environment: environment(),
        resolver: async () => [
          { address: '93.184.216.34', family: 4 },
          { address: '10.0.0.4', family: 4 },
        ],
      }),
    ).rejects.toMatchObject({ code: 'BLOCKED_HEALTH_URL' });
  });

  it('allows only the explicitly enabled local demo URL', async () => {
    const target = 'http://127.0.0.1:5001/health';
    const resolved = await resolveSafeHealthUrl(target, {
      environment: environment({
        ENABLE_LOCAL_DEMO: 'true',
        LOCAL_DEMO_HEALTH_URL: target,
      }),
    });
    expect(resolved.url.href).toBe(target);

    await expect(
      resolveSafeHealthUrl('http://127.0.0.1:5001/private', {
        environment: environment({
          ENABLE_LOCAL_DEMO: 'true',
          LOCAL_DEMO_HEALTH_URL: target,
        }),
      }),
    ).rejects.toMatchObject({ code: 'BLOCKED_HEALTH_URL' });
  });

  it('pins the HTTP request to the validated IP and does not follow redirects', async () => {
    const server = createServer((req, res) => {
      res.writeHead(302, { Location: 'http://127.0.0.1:1/secret' });
      res.end('ignored');
    });
    servers.push(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const target = `http://demo.local:${port}/health`;
    const result = await checkHealthEndpoint(target, {
      timeoutMs: 1000,
      resolver: async () => [{ address: '127.0.0.1', family: 4 }],
      environment: environment({
        ENABLE_LOCAL_DEMO: 'true',
        LOCAL_DEMO_HEALTH_URL: target,
      }),
    });

    expect(result).toMatchObject({
      ok: false,
      statusCode: 302,
      error: 'HTTP_302',
    });
  });

  it('bounds a stalled DNS lookup', async () => {
    const startedAt = Date.now();
    const result = await checkHealthEndpoint('https://slow.example/health', {
      timeoutMs: 20,
      resolver: () => new Promise(() => {}),
      environment: environment(),
    });

    expect(result.error).toBe('DNS_TIMEOUT');
    expect(Date.now() - startedAt).toBeLessThan(250);
  });

  it('does not make a request when DNS resolves to a private destination', async () => {
    const result = await checkHealthEndpoint('https://rebound.example/health', {
      resolver: async () => [{ address: '192.168.1.12', family: 4 }],
      environment: environment(),
    });
    expect(result.ok).toBe(false);
    expect(result.error).toBe('BLOCKED_HEALTH_URL');
  });
});
