import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { setupApp } from './setup-app.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  // Behind a proxy/load balancer, trust X-Forwarded-For so rate limits use the real client IP.
  app.set('trust proxy', 1);
  setupApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
