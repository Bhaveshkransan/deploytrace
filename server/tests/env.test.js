import { describe, expect, it } from 'vitest';
import { environmentSchema, parseEnvironment } from '../src/config/env.js';

const validEnvironment = {
  PORT: '4000',
  NODE_ENV: 'test',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/deploytrace-test',
  JWT_SECRET: 'test-secret-with-more-than-thirty-two-characters',
  CLIENT_URL: 'http://localhost:5173',
  ALLOW_PRIVATE_URLS: 'false',
  ENABLE_LOCAL_DEMO: 'false',
};

describe('environment configuration', () => {
  it('validates required configuration and converts the port to a number', () => {
    expect(parseEnvironment(validEnvironment)).toMatchObject({
      ...validEnvironment,
      PORT: 4000,
      ALLOW_PRIVATE_URLS: false,
      ENABLE_LOCAL_DEMO: false,
    });
  });

  it('parses false as false and true as true', () => {
    expect(
      environmentSchema.parse({
        ...validEnvironment,
        ALLOW_PRIVATE_URLS: 'false',
      }).ALLOW_PRIVATE_URLS,
    ).toBe(false);
    expect(
      environmentSchema.parse({
        ...validEnvironment,
        ENABLE_LOCAL_DEMO: 'false',
      }).ENABLE_LOCAL_DEMO,
    ).toBe(false);
    expect(
      environmentSchema.parse({
        ...validEnvironment,
        ALLOW_PRIVATE_URLS: 'true',
      }).ALLOW_PRIVATE_URLS,
    ).toBe(true);
    expect(
      environmentSchema.parse({
        ...validEnvironment,
        ENABLE_LOCAL_DEMO: 'true',
      }).ENABLE_LOCAL_DEMO,
    ).toBe(true);
  });

  it('rejects invalid boolean values and incomplete configuration', () => {
    expect(
      environmentSchema.safeParse({
        ...validEnvironment,
        ALLOW_PRIVATE_URLS: 'yes',
      }).success,
    ).toBe(false);
    expect(environmentSchema.safeParse({ PORT: 'not-a-port' }).success).toBe(
      false,
    );
    expect(
      environmentSchema.safeParse({
        ...validEnvironment,
        MONGODB_URI: 'not-a-uri',
      }).success,
    ).toBe(false);
  });
});
