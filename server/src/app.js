import express from 'express';

const app = express();

app.disable('x-powered-by');

app.use(express.json({ limit: '16kb' }));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    data: {
      status: 'ok',
      service: 'deploytrace-api',
      timestamp: new Date().toISOString(),
    },
  });
});

export default app;
