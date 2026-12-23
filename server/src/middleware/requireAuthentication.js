import User from '../models/User.js';
import { SESSION_COOKIE, verifySessionToken } from '../services/authService.js';

function unauthorized(res) {
  return res.status(401).json({
    error: {
      code: 'UNAUTHENTICATED',
      message: 'Authentication is required.',
      details: [],
    },
  });
}

export async function requireAuthentication(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) {
    return unauthorized(res);
  }

  let payload;
  try {
    payload = verifySessionToken(token);
  } catch {
    return unauthorized(res);
  }

  if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
    return unauthorized(res);
  }

  const user = await User.findById(payload.sub)
    .select('_id name email createdAt')
    .lean();
  if (!user) {
    return unauthorized(res);
  }

  req.user = user;
  next();
}
