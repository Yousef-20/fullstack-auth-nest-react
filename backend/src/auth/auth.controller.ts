import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.validation.js';
import type { SessionContext } from '../sessions/sessions.service.js';
import { AuthService, type AuthResult } from './auth.service.js';
import { AuthResponseDto } from './dto/auth-response.dto.js';
import { SignInDto } from './dto/signin.dto.js';
import { SignUpDto } from './dto/signup.dto.js';
import { REFRESH_COOKIE, clearRefreshCookie, setRefreshCookie } from './refresh-cookie.js';

/** Brute-force protection on credential endpoints: 5 attempts per minute per IP. */
const CREDENTIALS_LIMIT = { default: { limit: 5, ttl: 60_000 } };
/** Refresh runs on every page load, so it gets a looser limit. */
const REFRESH_LIMIT = { default: { limit: 30, ttl: 60_000 } };

@ApiTags('auth')
@ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
@Controller('auth')
export class AuthController {
  private readonly cookieEnv: Pick<Env, 'NODE_ENV' | 'COOKIE_SAMESITE'>;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.cookieEnv = {
      NODE_ENV: config.get('NODE_ENV', { infer: true }),
      COOKIE_SAMESITE: config.get('COOKIE_SAMESITE', { infer: true }),
    };
  }

  @Post('signup')
  @Throttle(CREDENTIALS_LIMIT)
  @ApiCreatedResponse({
    type: AuthResponseDto,
    description: 'Account created and signed in',
  })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'Email already registered' })
  async signUp(
    @Body() dto: SignUpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    return this.respond(res, await this.auth.signUp(dto, context(req)));
  }

  @Post('signin')
  @HttpCode(HttpStatus.OK)
  @Throttle(CREDENTIALS_LIMIT)
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  async signIn(
    @Body() dto: SignInDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    return this.respond(res, await this.auth.signIn(dto, context(req)));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle(REFRESH_LIMIT)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOkResponse({
    type: AuthResponseDto,
    description: 'New access token; refresh cookie rotated',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing, expired, revoked or reused refresh token',
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    try {
      return this.respond(res, await this.auth.refresh(refreshTokenOf(req), context(req)));
    } catch (err) {
      clearRefreshCookie(res, this.cookieEnv);
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiNoContentResponse({ description: 'Session revoked and cookie cleared' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(refreshTokenOf(req));
    clearRefreshCookie(res, this.cookieEnv);
  }

  private respond(res: Response, result: AuthResult): AuthResponseDto {
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt, this.cookieEnv);
    return {
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }
}

function refreshTokenOf(req: Request): string | undefined {
  const value: unknown = req.cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function context(req: Request): SessionContext {
  return { userAgent: req.get('user-agent')?.slice(0, 256), ip: req.ip };
}
