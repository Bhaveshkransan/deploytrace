import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { parseEnvironment } from '../config/env.js';
import User from '../models/User.js';

export const SESSION_COOKIE = 'deploytrace_session';
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  return User.create({ name, email, passwordHash });
}

export async function verifyCredentials(email, password) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return null;
  }
  return user;
}

export function createSessionToken(userId) {
  const { JWT_SECRET } = parseEnvironment();
  return jwt.sign({}, JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(userId),
    issuer: 'deploytrace-api',
    audience: 'deploytrace-client',
    expiresIn: '7d',
  });
}

export function verifySessionToken(token) {
  const { JWT_SECRET } = parseEnvironment();
  return jwt.verify(token, JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: 'deploytrace-api',
    audience: 'deploytrace-client',
  });
}

export function sessionCookieOptions() {
  const { NODE_ENV } = parseEnvironment();
  return {
    httpOnly: true,
    secure: NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_MS,
  };
}

export function clearSessionCookieOptions() {
  const { NODE_ENV } = parseEnvironment();
  return {
    httpOnly: true,
    secure: NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

export function toPublicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}
