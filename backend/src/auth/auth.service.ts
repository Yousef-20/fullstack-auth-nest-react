import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Env } from '../config/env.validation.js';
import { SessionsService, type SessionContext } from '../sessions/sessions.service.js';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import type { UserDocument } from '../users/user.schema.js';
import { UsersService } from '../users/users.service.js';
import type { SignInDto } from './dto/signin.dto.js';
import type { SignUpDto } from './dto/signup.dto.js';
import { PasswordHasher } from './password-hasher.js';

export interface AuthResult {
  accessToken: string;
  expiresIn: number;
  user: UserResponseDto;
  refreshToken: string;
  refreshExpiresAt: Date;
}

const INVALID_CREDENTIALS = 'Invalid email or password';

@Injectable()
export class AuthService implements OnModuleInit {
  /**
   * Hash verified when the email is unknown, so "no such user" and
   * "wrong password" take the same time and cannot be told apart.
   */
  private dummyHash: string;
  private readonly accessTtl: number;

  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly jwt: JwtService,
    private readonly hasher: PasswordHasher,
    config: ConfigService<Env, true>,
  ) {
    this.accessTtl = config.get('JWT_ACCESS_TTL', { infer: true });
  }

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hasher.hash('timing-equaliser-not-a-real-password');
  }

  async signUp(dto: SignUpDto, ctx: SessionContext): Promise<AuthResult> {
    const passwordHash = await this.hasher.hash(dto.password);
    const user = await this.users.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
    });
    return this.issueTokens(user, ctx);
  }

  async signIn(dto: SignInDto, ctx: SessionContext): Promise<AuthResult> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    const passwordOk = await this.hasher.verify(user?.passwordHash ?? this.dummyHash, dto.password);
    if (!user || !passwordOk) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    return this.issueTokens(user, ctx);
  }

  async refresh(refreshToken: string | undefined, ctx: SessionContext): Promise<AuthResult> {
    if (!refreshToken) throw new UnauthorizedException('Missing refresh token');

    const result = await this.sessions.rotate(refreshToken, ctx);
    if (result.status !== 'rotated') {
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    const user = await this.users.findById(result.userId);
    if (!user) {
      await this.sessions.revokeAllForUser(result.userId);
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    return {
      ...(await this.accessTokenFor(user)),
      refreshToken: result.refresh.token,
      refreshExpiresAt: result.refresh.expiresAt,
    };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.sessions.revoke(refreshToken);
  }

  private async issueTokens(user: UserDocument, ctx: SessionContext): Promise<AuthResult> {
    const refresh = await this.sessions.create(user.id as string, ctx);
    return {
      ...(await this.accessTokenFor(user)),
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  private async accessTokenFor(user: UserDocument) {
    const accessToken = await this.jwt.signAsync({
      sub: user.id as string,
      email: user.email,
    });
    return {
      accessToken,
      expiresIn: this.accessTtl,
      user: UserResponseDto.from(user),
    };
  }
}
