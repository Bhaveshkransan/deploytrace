import {
  sessionCookieOptions,
  clearSessionCookieOptions,
  createSessionToken,
  registerUser,
  toPublicUser,
  verifyCredentials,
  SESSION_COOKIE,
} from '../services/authService.js';

export async function register(req, res) {
  try {
    const user = await registerUser(req.validatedBody);
    res.cookie(
      SESSION_COOKIE,
      createSessionToken(user._id),
      sessionCookieOptions(),
    );
    return res.status(201).json({ data: { user: toPublicUser(user) } });
  } catch (error) {
    if (error?.code === 11000 && error?.keyPattern?.email) {
      return res.status(409).json({
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'An account with this email already exists.',
          details: [],
        },
      });
    }
    throw error;
  }
}

export async function login(req, res) {
  const user = await verifyCredentials(
    req.validatedBody.email,
    req.validatedBody.password,
  );
  if (!user) {
    return res.status(401).json({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
        details: [],
      },
    });
  }

  res.cookie(
    SESSION_COOKIE,
    createSessionToken(user._id),
    sessionCookieOptions(),
  );
  return res.status(200).json({ data: { user: toPublicUser(user) } });
}

export function logout(req, res) {
  res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions());
  return res.status(200).json({ data: { loggedOut: true } });
}

export function currentUser(req, res) {
  return res.status(200).json({ data: { user: toPublicUser(req.user) } });
}
