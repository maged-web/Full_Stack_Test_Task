import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

export const COOKIE_NAME = 'access_token';

export function cookieOptions(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.get<string>('NODE_ENV') === 'production',
    path: '/',
    maxAge: config.getOrThrow<number>('JWT_EXPIRES_IN_SECONDS') * 1000,
  };
}
