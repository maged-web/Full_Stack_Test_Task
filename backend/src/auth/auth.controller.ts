import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { toUserResponse, UserEnvelope } from '../users/user.response.js';
import { cookieOptions, COOKIE_NAME } from './auth.cookie.js';
import { AuthService } from './auth.service.js';
import { SigninDto } from './dto/signin.dto.js';
import { SignupDto } from './dto/signup.dto.js';

const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('signup')
  @Throttle(AUTH_THROTTLE)
  async signup(@Body() dto: SignupDto, @Res({ passthrough: true }) res: Response): Promise<UserEnvelope> {
    const { user, token } = await this.auth.signup(dto);
    res.cookie(COOKIE_NAME, token, cookieOptions(this.config));
    return { user: toUserResponse(user) };
  }

  @Post('signin')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  async signin(@Body() dto: SigninDto, @Res({ passthrough: true }) res: Response): Promise<UserEnvelope> {
    const { user, token } = await this.auth.signin(dto);
    res.cookie(COOKIE_NAME, token, cookieOptions(this.config));
    return { user: toUserResponse(user) };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    const { maxAge: _maxAge, ...options } = cookieOptions(this.config);
    res.clearCookie(COOKIE_NAME, options);
  }
}
