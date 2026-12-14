import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { SessionsService } from '../sessions/sessions.service.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { PasswordHasher } from './password-hasher.js';

const refresh = { token: 'refresh-token', expiresAt: new Date('2030-01-01') };

function fakeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'jane@example.com',
    name: 'Jane',
    createdAt: new Date('2026-01-01'),
    ...overrides,
  };
}

describe('AuthService', () => {
  let users: {
    create: ReturnType<typeof vi.fn>;
    findByEmailWithPassword: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
  };
  let sessions: {
    create: ReturnType<typeof vi.fn>;
    rotate: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
    revokeAllForUser: ReturnType<typeof vi.fn>;
  };
  let service: AuthService;
  let hasher: PasswordHasher;

  beforeEach(async () => {
    users = {
      create: vi.fn(),
      findByEmailWithPassword: vi.fn(),
      findById: vi.fn(),
    };
    sessions = {
      create: vi.fn().mockResolvedValue(refresh),
      rotate: vi.fn(),
      revoke: vi.fn(),
      revokeAllForUser: vi.fn(),
    };
    const jwt = { signAsync: vi.fn().mockResolvedValue('access-token') };
    const config = { get: vi.fn().mockReturnValue(900) };
    hasher = new PasswordHasher();

    service = new AuthService(
      users as unknown as UsersService,
      sessions as unknown as SessionsService,
      jwt as unknown as JwtService,
      hasher,
      config as unknown as ConfigService<never, true>,
    );
    await service.onModuleInit();
  });

  describe('signUp', () => {
    it('stores an argon2id hash, never the plain password', async () => {
      users.create.mockImplementation(async (data: { passwordHash: string }) =>
        fakeUser({ passwordHash: data.passwordHash }),
      );

      const result = await service.signUp(
        { email: 'jane@example.com', name: 'Jane', password: 'S3cure!pass' },
        {},
      );

      const { passwordHash } = users.create.mock.calls[0][0] as {
        passwordHash: string;
      };
      expect(passwordHash).not.toContain('S3cure!pass');
      expect(passwordHash.startsWith('$argon2id$')).toBe(true);
      expect(await argon2.verify(passwordHash, 'S3cure!pass')).toBe(true);
      expect(result).toMatchObject({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });
      expect(result.user).toEqual({
        id: 'user-1',
        email: 'jane@example.com',
        name: 'Jane',
        createdAt: new Date('2026-01-01'),
      });
    });

    it('propagates a duplicate-email conflict', async () => {
      users.create.mockRejectedValue(new ConflictException());
      await expect(
        service.signUp({ email: 'jane@example.com', name: 'Jane', password: 'S3cure!pass' }, {}),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(sessions.create).not.toHaveBeenCalled();
    });
  });

  describe('signIn', () => {
    it('signs in with the correct password', async () => {
      const passwordHash = await argon2.hash('S3cure!pass');
      users.findByEmailWithPassword.mockResolvedValue(fakeUser({ passwordHash }));

      const result = await service.signIn(
        { email: 'jane@example.com', password: 'S3cure!pass' },
        {},
      );
      expect(result.accessToken).toBe('access-token');
      expect(sessions.create).toHaveBeenCalledWith('user-1', {});
    });

    it('rejects a wrong password with a generic message', async () => {
      const passwordHash = await argon2.hash('S3cure!pass');
      users.findByEmailWithPassword.mockResolvedValue(fakeUser({ passwordHash }));

      await expect(
        service.signIn({ email: 'jane@example.com', password: 'nope' }, {}),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    });

    it('still runs a hash verification when the email is unknown (no timing oracle)', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      const verify = vi.spyOn(hasher, 'verify');

      await expect(
        service.signIn({ email: 'ghost@example.com', password: 'whatever' }, {}),
      ).rejects.toThrow('Invalid email or password');
      expect(verify).toHaveBeenCalledTimes(1);
    });
  });

  describe('refresh', () => {
    it('rejects a missing token without touching the store', async () => {
      await expect(service.refresh(undefined, {})).rejects.toBeInstanceOf(UnauthorizedException);
      expect(sessions.rotate).not.toHaveBeenCalled();
    });

    it.each(['invalid', 'reused'] as const)('rejects a %s token', async (status) => {
      sessions.rotate.mockResolvedValue({ status, userId: 'user-1' });
      await expect(service.refresh('t', {})).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('returns a new access token and the rotated refresh token', async () => {
      sessions.rotate.mockResolvedValue({
        status: 'rotated',
        userId: 'user-1',
        refresh,
      });
      users.findById.mockResolvedValue(fakeUser());

      const result = await service.refresh('old', {});
      expect(result).toMatchObject({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });
    });
  });
});
