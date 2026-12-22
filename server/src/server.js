import app from './app.js';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config({ path: new URL('../../.env', import.meta.url) });

const PORT = process.env.PORT || 4000;

async function startServer() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is missing from .env');
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log('MongoDB connected');

  app.listen(PORT, (error) => {
    if (error) {
      console.error('Server failed to start:', error.message);
      process.exit(1);
    }
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  if (error instanceof mongoose.mongo.MongoServerError) {
    console.error('MongoDB authentication failed:', error.message);
  } else {
    console.error('Server failed to start:', error.message);
  }
  process.exit(1);
});