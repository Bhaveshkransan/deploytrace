import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import http from 'node:http';
import https from 'node:https';
import ipaddr from 'ipaddr.js';
import { parseEnvironment } from '../config/env.js';

export class HealthUrlError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'HealthUrlError';
    this.code = code;
  }
}

function parseAddress(address) {
  let parsed = ipaddr.parse(address);
  if (parsed.kind() === 'ipv6' && parsed.isIPv4MappedAddress()) {
    parsed = parsed.toIPv4Address();
  }
  return parsed;
}

export function isPublicAddress(address) {
  try {
    return parseAddress(address).range() === 'unicast';
  } catch {
    return false;
  }
}

function isLoopbackAddress(address) {
  try {
    return parseAddress(address).range() === 'loopback';
  } catch {
    return false;
  }
}

function withTimeout(promise, timeoutMs) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new HealthUrlError('DNS_TIMEOUT', 'Health URL lookup timed out.'),
          ),
        timeoutMs,
      );
    }),
  ]).finally(() => clearTimeout(timer));
}

async function lookupAddresses(hostname, resolver, timeoutMs) {
  const normalizedHost = hostname.replace(/^\[|\]$/g, '');
  const family = isIP(normalizedHost);
  if (family) {
    return [{ address: normalizedHost, family }];
  }

  try {
    const records = await withTimeout(
      resolver(normalizedHost, { all: true, verbatim: true }),
      timeoutMs,
    );
    if (!Array.isArray(records) || records.length === 0) {
      throw new HealthUrlError(
        'DNS_FAILED',
        'Health URL host could not be resolved.',
      );
    }
    return records;
  } catch (error) {
    if (error instanceof HealthUrlError) throw error;
    throw new HealthUrlError(
      'DNS_FAILED',
      'Health URL host could not be resolved.',
    );
  }
}

function isExplicitDemoUrl(url, environment) {
  if (!environment.ENABLE_LOCAL_DEMO || !environment.LOCAL_DEMO_HEALTH_URL) {
    return false;
  }

  try {
    const configuredUrl = new URL(environment.LOCAL_DEMO_HEALTH_URL);
    return (
      url.href === configuredUrl.href &&
      !configuredUrl.username &&
      !configuredUrl.password &&
      ['http:', 'https:'].includes(configuredUrl.protocol)
    );
  } catch {
    return false;
  }
}

export async function resolveSafeHealthUrl(
  rawUrl,
  {
    environment = parseEnvironment(),
    resolver = lookup,
    timeoutMs = 5000,
  } = {},
) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new HealthUrlError('INVALID_HEALTH_URL', 'Health URL is invalid.');
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new HealthUrlError(
      'INVALID_HEALTH_URL',
      'Health URL must use HTTP or HTTPS.',
    );
  }
  if (url.username || url.password || !url.hostname) {
    throw new HealthUrlError(
      'INVALID_HEALTH_URL',
      'Health URL credentials are not allowed.',
    );
  }
  url.hash = '';

  const isDemo = isExplicitDemoUrl(url, environment);
  const addresses = await lookupAddresses(url.hostname, resolver, timeoutMs);
  const allowedAddresses = isDemo
    ? addresses.every(({ address }) => isLoopbackAddress(address))
    : addresses.every(({ address }) => isPublicAddress(address));

  if (!allowedAddresses) {
    throw new HealthUrlError(
      'BLOCKED_HEALTH_URL',
      'Health URL resolves to a disallowed network address.',
    );
  }

  return {
    url,
    address: addresses[0].address,
    family: addresses[0].family || isIP(addresses[0].address),
  };
}

function requestPinnedHealthCheck(target, timeoutMs, startedAt) {
  return new Promise((resolve) => {
    const transport = target.url.protocol === 'https:' ? https : http;
    const finish = (result) => {
      clearTimeout(timer);
      resolve({
        ...result,
        responseMs: Math.max(0, Date.now() - startedAt),
      });
    };

    let settled = false;
    let request;
    const complete = (result) => {
      if (settled) return;
      settled = true;
      finish(result);
    };

    const timer = setTimeout(() => {
      request?.destroy();
      complete({
        ok: false,
        statusCode: null,
        error: 'TIMEOUT',
      });
    }, timeoutMs);

    try {
      request = transport.request(
        target.url,
        {
          method: 'GET',
          headers: {
            Accept: '*/*',
            'User-Agent': 'DeployTrace-Monitor/1.0',
          },
          lookup: (hostname, options, callback) => {
            const resolved = {
              address: target.address,
              family: target.family,
            };
            if (options?.all) {
              callback(null, [resolved]);
            } else {
              callback(null, resolved.address, resolved.family);
            }
          },
        },
        (response) => {
          const statusCode = response.statusCode || null;
          complete({
            ok: statusCode >= 200 && statusCode < 300,
            statusCode,
            error:
              statusCode >= 200 && statusCode < 300
                ? null
                : `HTTP_${statusCode || 'ERROR'}`,
          });
          response.destroy();
        },
      );
      request.on('error', () => {
        complete({
          ok: false,
          statusCode: null,
          error: 'NETWORK_ERROR',
        });
      });
      request.end();
    } catch {
      complete({
        ok: false,
        statusCode: null,
        error: 'NETWORK_ERROR',
      });
    }
  });
}

export async function checkHealthEndpoint(
  rawUrl,
  {
    timeoutMs = 5000,
    environment = parseEnvironment(),
    resolver = lookup,
  } = {},
) {
  const startedAt = Date.now();
  let target;
  try {
    const remaining = timeoutMs - (Date.now() - startedAt);
    if (remaining <= 0)
      throw new HealthUrlError('DNS_TIMEOUT', 'Health URL lookup timed out.');
    target = await resolveSafeHealthUrl(rawUrl, {
      environment,
      resolver,
      timeoutMs: remaining,
    });
  } catch (error) {
    return {
      ok: false,
      statusCode: null,
      responseMs: Math.max(0, Date.now() - startedAt),
      error: error instanceof HealthUrlError ? error.code : 'DNS_FAILED',
    };
  }

  const remaining = timeoutMs - (Date.now() - startedAt);
  if (remaining <= 0) {
    return {
      ok: false,
      statusCode: null,
      responseMs: Math.max(0, Date.now() - startedAt),
      error: 'TIMEOUT',
    };
  }

  return requestPinnedHealthCheck(target, remaining, startedAt);
}
