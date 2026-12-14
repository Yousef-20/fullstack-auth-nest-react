import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import { Model, Types } from 'mongoose';
import type { Env } from '../config/env.validation.js';
import { Session } from './session.schema.js';

export interface SessionContext {
  userAgent?: string;
  ip?: string;
}

export interface IssuedRefreshToken {
  token: string;
  expiresAt: Date;
}

export type RotateResult =
  | { status: 'rotated'; userId: string; refresh: IssuedRefreshToken }
  | { status: 'invalid' }
  | { status: 'reused'; userId: string };

/**
 * Two tabs refreshing at the same moment both send the same cookie; the
 * loser must not be mistaken for a thief. A replay inside this window is
 * rejected but does not revoke anything (the browser already holds the
 * new cookie, so the client simply retries).
 */
export const REUSE_GRACE_MS = 10_000;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);
  private readonly ttlMs: number;

  constructor(
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    config: ConfigService<Env, true>,
  ) {
    this.ttlMs = config.get('REFRESH_TTL_DAYS', { infer: true }) * 24 * 60 * 60 * 1000;
  }

  /** Opens a new session and returns the raw refresh token (never stored). */
  async create(userId: string, ctx: SessionContext = {}): Promise<IssuedRefreshToken> {
    const refresh = this.newToken();
    await this.sessions.create({
      userId: new Types.ObjectId(userId),
      tokenHash: hash(refresh.token),
      expiresAt: refresh.expiresAt,
      userAgent: ctx.userAgent,
      ip: ctx.ip,
    });
    return refresh;
  }

  /**
   * Exchanges a refresh token for a new one (rotation). Presenting a token
   * that was already rotated means it leaked: every session of that user is
   * revoked, forcing a fresh sign-in everywhere.
   */
  async rotate(token: string, ctx: SessionContext = {}): Promise<RotateResult> {
    const tokenHash = hash(token);
    const next = this.newToken();

    // Atomic swap: two concurrent refreshes with the same token cannot both win.
    const session = await this.sessions
      .findOneAndUpdate(
        { tokenHash, expiresAt: { $gt: new Date() } },
        {
          $set: {
            tokenHash: hash(next.token),
            previousTokenHash: tokenHash,
            rotatedAt: new Date(),
            expiresAt: next.expiresAt,
            userAgent: ctx.userAgent,
            ip: ctx.ip,
          },
        },
        { new: true },
      )
      .exec();

    if (session) {
      return {
        status: 'rotated',
        userId: session.userId.toString(),
        refresh: next,
      };
    }

    const reused = await this.sessions.findOne({ previousTokenHash: tokenHash }).exec();
    if (reused) {
      if (reused.rotatedAt && Date.now() - reused.rotatedAt.getTime() < REUSE_GRACE_MS) {
        return { status: 'invalid' };
      }
      const userId = reused.userId.toString();
      this.logger.warn({ userId }, 'Refresh token reuse detected; revoking all sessions');
      await this.revokeAllForUser(userId);
      return { status: 'reused', userId };
    }

    return { status: 'invalid' };
  }

  async revoke(token: string): Promise<void> {
    await this.sessions.deleteOne({ tokenHash: hash(token) }).exec();
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.sessions.deleteMany({ userId: new Types.ObjectId(userId) }).exec();
  }

  private newToken(): IssuedRefreshToken {
    return {
      token: randomBytes(32).toString('base64url'),
      expiresAt: new Date(Date.now() + this.ttlMs),
    };
  }
}
