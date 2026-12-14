import type { ConfigService } from '@nestjs/config';
import mongoose, { Types, type Model } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Session, SessionSchema } from './session.schema.js';
import { REUSE_GRACE_MS, SessionsService } from './sessions.service.js';

describe('SessionsService', () => {
  let mongo: MongoMemoryServer;
  let model: Model<Session>;
  let service: SessionsService;
  const userId = new Types.ObjectId().toString();

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    model = mongoose.model(Session.name, SessionSchema) as unknown as Model<Session>;
    await model.syncIndexes();
  }, 120_000);

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });

  beforeEach(async () => {
    await model.deleteMany({});
    const config = { get: vi.fn().mockReturnValue(7) };
    service = new SessionsService(model, config as unknown as ConfigService<never, true>);
  });

  it('stores only a hash of the refresh token', async () => {
    const { token, expiresAt } = await service.create(userId, {
      userAgent: 'vitest',
    });
    const [stored] = await model.find().lean();

    expect(stored.tokenHash).not.toBe(token);
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.userAgent).toBe('vitest');
    expect(expiresAt.getTime() - Date.now()).toBeGreaterThan(6.9 * 24 * 3600 * 1000);
  });

  it('rotates a valid token into a new one', async () => {
    const first = await service.create(userId);
    const result = await service.rotate(first.token);

    expect(result.status).toBe('rotated');
    if (result.status !== 'rotated') return;
    expect(result.userId).toBe(userId);
    expect(result.refresh.token).not.toBe(first.token);
    expect(await model.countDocuments()).toBe(1);
  });

  it('treats a replayed (already rotated) token as theft and revokes every session', async () => {
    const first = await service.create(userId);
    await service.create(userId); // a second device
    const rotated = await service.rotate(first.token);
    expect(rotated.status).toBe('rotated');
    // Move the rotation outside the concurrent-refresh grace window.
    await model.updateMany({}, { rotatedAt: new Date(Date.now() - REUSE_GRACE_MS - 1) });

    expect(await service.rotate(first.token)).toEqual({
      status: 'reused',
      userId,
    });
    expect(await model.countDocuments({ userId: new Types.ObjectId(userId) })).toBe(0);
  });

  it('concurrent refreshes: one wins, the other is rejected without revoking the session', async () => {
    const first = await service.create(userId);
    const results = await Promise.all([service.rotate(first.token), service.rotate(first.token)]);

    expect(results.map((r) => r.status).sort()).toEqual(['invalid', 'rotated']);
    expect(await model.countDocuments({ userId: new Types.ObjectId(userId) })).toBe(1);
  });

  it('rejects unknown and expired tokens', async () => {
    expect(await service.rotate('never-issued')).toEqual({ status: 'invalid' });

    const expired = await service.create(userId);
    await model.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect(await service.rotate(expired.token)).toEqual({ status: 'invalid' });
  });

  it('revoke removes only the given session', async () => {
    const a = await service.create(userId);
    await service.create(userId);
    await service.revoke(a.token);
    expect(await model.countDocuments()).toBe(1);
    expect((await service.rotate(a.token)).status).toBe('invalid');
  });
});
