import mongoose from 'mongoose';

export async function connectToDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function checkDatabaseReadiness(timeoutMs = 1500) {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    throw new Error('Database is not connected');
  }

  let timeout;
  try {
    await Promise.race([
      mongoose.connection.db.command({ ping: 1 }, { maxTimeMS: timeoutMs }),
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error('Database ping timed out')),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}
