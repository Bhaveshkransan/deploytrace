import { Router } from 'express';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    data: {
      status: 'ok',
      service: 'deploytrace-api',
      timestamp: new Date().toISOString(),
    },
  });
});

router.get('/ready', async (req, res) => {
  try {
    await req.app.locals.checkDatabaseReadiness();
    res.status(200).json({ data: { status: 'ready' } });
  } catch {
    res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The service is not ready.',
        details: [],
      },
    });
  }
});

export default router;
