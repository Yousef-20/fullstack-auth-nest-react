import request from 'supertest';
import { createTestApp, type TestContext } from './test-app.js';

const user = {
  email: 'Jane@Example.com',
  name: 'Jane Doe',
  password: 'S3cure!pass',
};

function refreshCookieOf(res: request.Response): string {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const cookie = cookies.find((c) => c.startsWith('refresh_token='));
  if (!cookie) throw new Error('refresh_token cookie not set');
  return cookie.split(';')[0];
}

describe('Auth flow (e2e)', () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  describe('POST /api/auth/signup', () => {
    it('rejects invalid input with every validation message', async () => {
      const res = await http()
        .post('/api/auth/signup')
        .send({ email: 'nope', name: 'Jo', password: 'abc' })
        .expect(400);

      expect(res.body).toMatchObject({
        statusCode: 400,
        path: '/api/auth/signup',
      });
      expect(res.body.message).toEqual(
        expect.arrayContaining([
          'Email must be a valid email address',
          'Name must be at least 3 characters long',
          'Password must be at least 8 characters long',
          'Password must contain at least one number',
          'Password must contain at least one special character',
        ]),
      );
    });

    it('rejects unknown fields', async () => {
      await http()
        .post('/api/auth/signup')
        .send({ ...user, role: 'admin' })
        .expect(400);
    });

    it('creates the account, returns an access token and sets a hardened refresh cookie', async () => {
      const res = await http().post('/api/auth/signup').send(user).expect(201);

      expect(res.body).toMatchObject({
        accessToken: expect.any(String),
        expiresIn: 900,
        user: {
          email: 'jane@example.com',
          name: 'Jane Doe',
          id: expect.any(String),
        },
      });
      expect(JSON.stringify(res.body)).not.toMatch(/password/i);

      const cookie = ([] as string[])
        .concat(res.headers['set-cookie'])
        .find((c) => c.startsWith('refresh_token='))!;
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
      expect(cookie).toMatch(/Path=\/api\/auth/i);
    });

    it('returns 409 for an email that is already registered (case-insensitive)', async () => {
      const res = await http()
        .post('/api/auth/signup')
        .send({ ...user, email: 'JANE@example.com' })
        .expect(409);
      expect(res.body.message).toBe('An account with this email already exists');
    });
  });

  describe('POST /api/auth/signin', () => {
    it('returns the same generic 401 for a wrong password and an unknown email', async () => {
      const wrongPassword = await http()
        .post('/api/auth/signin')
        .send({ email: user.email, password: 'Wrong!pass1' })
        .expect(401);
      const unknownEmail = await http()
        .post('/api/auth/signin')
        .send({ email: 'ghost@example.com', password: 'Wrong!pass1' })
        .expect(401);

      expect(wrongPassword.body.message).toBe('Invalid email or password');
      expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    });

    it('signs in with valid credentials', async () => {
      const res = await http()
        .post('/api/auth/signin')
        .send({ email: user.email, password: user.password })
        .expect(200);
      expect(res.body.user.email).toBe('jane@example.com');
    });
  });

  describe('protected endpoint + session lifecycle', () => {
    it('GET /api/users/me requires a valid access token', async () => {
      await http().get('/api/users/me').expect(401);
      await http().get('/api/users/me').set('Authorization', 'Bearer not-a-jwt').expect(401);
    });

    it('signin -> me -> refresh (rotates) -> reuse detected -> logout', async () => {
      const signin = await http()
        .post('/api/auth/signin')
        .send({ email: user.email, password: user.password })
        .expect(200);
      const firstCookie = refreshCookieOf(signin);

      const me = await http()
        .get('/api/users/me')
        .set('Authorization', `Bearer ${signin.body.accessToken}`)
        .expect(200);
      expect(me.body).toMatchObject({
        email: 'jane@example.com',
        name: 'Jane Doe',
      });
      expect(me.body).not.toHaveProperty('passwordHash');

      const refreshed = await http()
        .post('/api/auth/refresh')
        .set('Cookie', firstCookie)
        .expect(200);
      const secondCookie = refreshCookieOf(refreshed);
      expect(secondCookie).not.toBe(firstCookie);
      await http()
        .get('/api/users/me')
        .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
        .expect(200);

      // The rotated-away token is dead. (Replays inside the 10s concurrent-refresh
      // grace window are rejected without revoking; theft detection beyond the
      // window is covered in sessions.service.spec.ts.)
      await http().post('/api/auth/refresh').set('Cookie', firstCookie).expect(401);

      // Logout revokes the session server-side: the cookie is useless afterwards.
      const logout = await http().post('/api/auth/logout').set('Cookie', secondCookie).expect(204);
      expect(([] as string[]).concat(logout.headers['set-cookie']).join()).toMatch(
        /refresh_token=;/,
      );
      await http().post('/api/auth/refresh').set('Cookie', secondCookie).expect(401);
    });

    it('refresh without a cookie is rejected', async () => {
      await http().post('/api/auth/refresh').expect(401);
    });
  });
});
