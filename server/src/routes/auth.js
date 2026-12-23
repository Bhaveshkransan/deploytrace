import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  currentUser,
  login,
  logout,
  register,
} from '../controllers/authController.js';
import { requireAuthentication } from '../middleware/requireAuthentication.js';
import { validateBody } from '../middleware/validateBody.js';
import { loginSchema, registerSchema } from '../validators/auth.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many login attempts. Try again later.',
      details: [],
    },
  },
});

router.post('/register', validateBody(registerSchema), register);
router.post('/login', loginLimiter, validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', requireAuthentication, currentUser);

export default router;
