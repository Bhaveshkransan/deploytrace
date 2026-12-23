import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import app from './app.js';
import { connectToDatabase } from './config/database.js';
import { parseEnvironment } from './config/env.js';

export async function startServer() {
  let server;

  try {
    const config = parseEnvironment();
    await connectToDatabase(config.MONGODB_URI);
    server = await new Promise((resolveServer, reject) => {
      const listeningServer = app.listen(config.PORT, () =>
        resolveServer(listeningServer),
      );
      listeningServer.once('error', reject);
    });

    console.info(`DeployTrace API listening on port ${config.PORT}.`);

    let shuttingDown = false;
    const shutdown = (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.info(`Received ${signal}; shutting down.`);

      const forceClose = setTimeout(() => server.closeAllConnections(), 10000);
      forceClose.unref();
      server.close(async (error) => {
        clearTimeout(forceClose);
        try {
          await mongoose.disconnect();
        } catch {
          console.error('Database disconnect failed during shutdown.');
          process.exitCode = 1;
        }
        if (error) {
          console.error('HTTP server shutdown failed.');
          process.exitCode = 1;
        }
      });
    };

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    return server;
  } catch {
    console.error(
      'DeployTrace API startup failed. Check environment configuration and MongoDB availability.',
    );
    try {
      await mongoose.disconnect();
    } catch {
      console.error('Database cleanup failed after startup failure.');
    }
    process.exitCode = 1;
    return undefined;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await startServer();
}
