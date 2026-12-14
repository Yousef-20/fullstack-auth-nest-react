import request from 'supertest';
import { createTestApp, type TestContext } from './test-app.js';

describe('Rate limiting (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('blocks the 6th sign-in attempt within a minute', async () => {
    const attempt = () =>
      request(ctx.app.getHttpServer())
        .post('/api/auth/signin')
        .send({ email: 'brute@example.com', password: 'Guess!123' });

    for (let i = 0; i < 5; i++) {
      await attempt().expect(401);
    }
    const blocked = await attempt().expect(429);
    expect(blocked.body.statusCode).toBe(429);
  });
});
