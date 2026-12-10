import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer | undefined;

// E2E_MONGODB_URI points the suite at an existing Mongo (use a throwaway database name);
// otherwise a mongod is downloaded and started in memory.
export async function setup(): Promise<void> {
  if (process.env.E2E_MONGODB_URI) {
    process.env.MONGODB_URI = process.env.E2E_MONGODB_URI;
    return;
  }
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri('auth_e2e');
}

export async function teardown(): Promise<void> {
  await mongod?.stop();
}
