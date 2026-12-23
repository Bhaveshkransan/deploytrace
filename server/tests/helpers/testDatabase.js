import mongoose from 'mongoose';
import { parseEnvironment } from '../../src/config/env.js';

const TEST_DATABASE_NAME = 'deploytrace_test';

export async function connectToTestDatabase() {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Refusing to use the test database outside test mode.');
  }

  const uri = new URL(parseEnvironment().MONGODB_URI);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname)) {
    throw new Error('Tests require a local MongoDB instance.');
  }
  uri.pathname = `/${TEST_DATABASE_NAME}`;
  await mongoose.connect(uri.toString(), { serverSelectionTimeoutMS: 5000 });
  if (mongoose.connection.name !== TEST_DATABASE_NAME) {
    await mongoose.disconnect();
    throw new Error('Refusing to run tests against a non-test database.');
  }
}

export async function clearTestUsers(User) {
  if (mongoose.connection.name !== TEST_DATABASE_NAME) {
    throw new Error('Refusing to clear users outside the test database.');
  }
  await User.deleteMany({});
}
