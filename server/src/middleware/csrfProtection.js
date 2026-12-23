import { parseEnvironment } from '../config/env.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfProtection(req, res, next) {
  if (safeMethods.has(req.method)) {
    return next();
  }

  const expectedOrigin = new URL(parseEnvironment().CLIENT_URL).origin;
  const requestOrigin = req.get('origin');

  if (requestOrigin !== expectedOrigin) {
    return res.status(403).json({
      error: {
        code: 'CSRF_ORIGIN_REJECTED',
        message: 'Request origin is not allowed.',
        details: [],
      },
    });
  }

  next();
}
