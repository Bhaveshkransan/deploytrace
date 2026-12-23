import mongoose from 'mongoose';
import { parseEnvironment } from '../../src/config/env.js';

function assertTestDatabaseName(name) {
  if (!/^deploytrace_[a-z0-9_]+_test$/.test(name)) {
    throw new Error('Refusing to use a database not reserved for tests.');
  }
}

export async function connectToTestDatabase(
  databaseName = 'deploytrace_auth_test',
) {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Refusing to use the test database outside test mode.');
  }
  assertTestDatabaseName(databaseName);

  const uri = new URL(parseEnvironment().MONGODB_URI);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname)) {
    throw new Error('Tests require a local MongoDB instance.');
  }
  uri.pathname = `/${databaseName}`;
  await mongoose.connect(uri.toString(), { serverSelectionTimeoutMS: 5000 });
  if (mongoose.connection.name !== databaseName) {
    await mongoose.disconnect();
    throw new Error('Refusing to run tests against a non-test database.');
  }
}

export async function clearTestUsers(User) {
  assertTestDatabaseName(mongoose.connection.name);
  await User.deleteMany({});
}

export async function clearTestCollections(...models) {
  assertTestDatabaseName(mongoose.connection.name);
  for (const model of models) {
    await model.deleteMany({});
  }
}
