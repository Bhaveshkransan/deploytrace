import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/health', () => {
  it('returns the expected healthy response and an ISO timestamp', async () => {
    const response = await request(
      createApp({ clientUrl: 'http://localhost:5173' }),
    )
      .get('/api/health')
      .expect(200);

    expect(response.body).toEqual({
      data: {
        status: 'ok',
        service: 'deploytrace-api',
        timestamp: expect.any(String),
      },
    });
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
    expect(new Date(response.body.data.timestamp).toISOString()).toBe(
      response.body.data.timestamp,
    );
  });
});

describe('API errors', () => {
  it('returns a structured 404 for an unknown route', async () => {
    const response = await request(createApp())
      .get('/api/nonexistent')
      .expect(404);

    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
        details: [],
      },
    });
  });

  it('returns a structured 400 for invalid JSON', async () => {
    const response = await request(createApp())
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":')
      .expect(400);

    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(response.body.error.details).toEqual([]);
  });
});

describe('GET /api/ready', () => {
  it('returns ready when the database ping succeeds', async () => {
    const databaseReadiness = vi.fn().mockResolvedValue(undefined);
    const response = await request(createApp({ databaseReadiness }))
      .get('/api/ready')
      .expect(200);

    expect(databaseReadiness).toHaveBeenCalledOnce();
    expect(response.body).toEqual({ data: { status: 'ready' } });
  });

  it('returns a sanitized 503 when the database ping fails', async () => {
    const databaseReadiness = vi
      .fn()
      .mockRejectedValue(new Error('private database details'));
    const response = await request(createApp({ databaseReadiness }))
      .get('/api/ready')
      .expect(503);

    expect(response.body).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: expect.any(String),
        details: [],
      },
    });
    expect(JSON.stringify(response.body)).not.toContain(
      'private database details',
    );
  });
});
