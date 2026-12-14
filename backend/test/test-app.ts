import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { App } from 'supertest/types.js';

export interface TestContext {
  app: INestApplication<App>;
  close: () => Promise<void>;
}

/**
 * Boots the real AppModule (same pipeline as production via `setupApp`)
 * against a throwaway in-memory MongoDB. No external services needed.
 */
export async function createTestApp(): Promise<TestContext> {
  const mongo = await MongoMemoryServer.create();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: mongo.getUri('auth-test'),
    JWT_ACCESS_SECRET: 'test-secret-that-is-definitely-longer-than-32-chars',
    JWT_ACCESS_TTL: '900',
    REFRESH_TTL_DAYS: '7',
    FRONTEND_URL: 'http://localhost:5173',
    COOKIE_SAMESITE: 'strict',
    SWAGGER_ENABLED: 'false',
    LOG_LEVEL: 'fatal',
  });

  // Imported after env is set: ConfigModule validates process.env on import.
  const { AppModule } = await import('../src/app.module.js');
  const { setupApp } = await import('../src/setup-app.js');

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  setupApp(app);
  await app.init();

  return {
    app,
    close: async () => {
      await app.close();
      await mongo.stop();
    },
  };
}
