import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import type { UserDocument } from '../users/user.schema.js';
import { UsersService } from '../users/users.service.js';
import type { SigninDto } from './dto/signin.dto.js';
import type { SignupDto } from './dto/signup.dto.js';

export const HASH_OPTIONS = { type: argon2.argon2id } as const;

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash: string;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await argon2.hash(randomBytes(16).toString('hex'), HASH_OPTIONS);
  }

  async signup(dto: SignupDto): Promise<{ user: UserDocument; token: string }> {
    const password = await argon2.hash(dto.password, HASH_OPTIONS);
    const user = await this.users.create({ email: dto.email, name: dto.name, password });
    return { user, token: await this.sign(user) };
  }

  async signin(dto: SigninDto): Promise<{ user: UserDocument; token: string }> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    const valid = await argon2.verify(user?.password ?? this.dummyHash, dto.password);
    if (!user || !valid) throw new UnauthorizedException('Invalid email or password');
    return { user, token: await this.sign(user) };
  }

  private sign(user: UserDocument): Promise<string> {
    return this.jwt.signAsync({ sub: user.id as string });
  }
}
