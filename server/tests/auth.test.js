import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import {
  clearTestUsers,
  connectToTestDatabase,
} from './helpers/testDatabase.js';

const origin = 'http://localhost:5173';
const app = createApp({ clientUrl: origin });
const validUser = {
  name: 'DeployTrace Tester',
  email: 'tester@example.test',
  password: 'correct horse battery staple',
};

beforeAll(() => connectToTestDatabase('deploytrace_auth_test'));
beforeEach(() => clearTestUsers(User));
afterAll(async () => {
  await mongoose.disconnect();
});

describe('authentication', () => {
  it('registers a normalized user and sets an HTTP-only session cookie', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', origin)
      .send({
        ...validUser,
        name: '  DeployTrace Tester  ',
        email: 'TESTER@example.test',
      })
      .expect(201);

    expect(response.body.data.user).toMatchObject({
      name: 'DeployTrace Tester',
      email: 'tester@example.test',
    });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.headers['set-cookie'][0]).toMatch(
      /deploytrace_session=.*HttpOnly/i,
    );

    const storedUser = await User.findOne({ email: validUser.email }).select(
      '+passwordHash',
    );
    expect(storedUser.passwordHash).not.toBe(validUser.password);
  });

  it.each([
    [{ ...validUser, email: 'invalid' }, 'email'],
    [{ ...validUser, password: 'short' }, 'password'],
  ])('rejects invalid registration data', async (body) => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', origin)
      .send(body)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).not.toHaveLength(0);
  });

  it('rejects duplicate email addresses case-insensitively', async () => {
    await request(app)
      .post('/api/auth/register')
      .set('Origin', origin)
      .send(validUser)
      .expect(201);
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', origin)
      .send({ ...validUser, email: validUser.email.toUpperCase() })
      .expect(409);

    expect(response.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('logs in with valid credentials and returns a generic invalid-credential error', async () => {
    await request(app)
      .post('/api/auth/register')
      .set('Origin', origin)
      .send(validUser)
      .expect(201);

    const success = await request(app)
      .post('/api/auth/login')
      .set('Origin', origin)
      .send({ email: validUser.email, password: validUser.password })
      .expect(200);
    expect(success.body.data.user.email).toBe(validUser.email);
    expect(success.body.data.user).not.toHaveProperty('passwordHash');

    const failure = await request(app)
      .post('/api/auth/login')
      .set('Origin', origin)
      .send({ email: validUser.email, password: 'incorrect password' })
      .expect(401);
    expect(failure.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(failure.body.error.message).toBe('Email or password is incorrect.');
  });

  it('protects the current-user endpoint and clears the session on logout', async () => {
    await request(app).get('/api/auth/me').expect(401);

    const agent = request.agent(app);
    await agent
      .post('/api/auth/register')
      .set('Origin', origin)
      .send(validUser)
      .expect(201);
    const current = await agent.get('/api/auth/me').expect(200);
    expect(current.body.data.user.email).toBe(validUser.email);
    expect(current.body.data.user).not.toHaveProperty('passwordHash');

    const logout = await agent
      .post('/api/auth/logout')
      .set('Origin', origin)
      .expect(200);
    expect(logout.body.data.loggedOut).toBe(true);
    await agent.get('/api/auth/me').expect(401);
  });

  it('rejects state-changing requests without the configured origin', async () => {
    const response = await request(app).post('/api/auth/logout').expect(403);
    expect(response.body.error.code).toBe('CSRF_ORIGIN_REJECTED');
  });
});
