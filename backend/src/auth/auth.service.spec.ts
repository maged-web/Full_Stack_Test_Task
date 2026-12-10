import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { AuthService, HASH_OPTIONS } from './auth.service.js';
import type { UsersService } from '../users/users.service.js';

const PASSWORD = 'Passw0rd!x';

describe('AuthService', () => {
  const users = { create: vi.fn(), findByEmailWithPassword: vi.fn(), findById: vi.fn() };
  const jwt = new JwtService({ secret: 'x'.repeat(32), signOptions: { algorithm: 'HS256' } });
  let service: AuthService;

  beforeAll(async () => {
    service = new AuthService(users as unknown as UsersService, jwt);
    await service.onModuleInit();
  });
  beforeEach(() => vi.clearAllMocks());

  it('signup stores an argon2 hash, not the plain password', async () => {
    users.create.mockImplementation((d: { email: string; password: string }) => Promise.resolve({ id: 'u1', ...d }));
    const { token } = await service.signup({ email: 'a@b.co', name: 'Alice', password: PASSWORD });
    const stored = (users.create.mock.calls[0] as [{ password: string }])[0].password;
    expect(stored).not.toBe(PASSWORD);
    expect(stored.startsWith('$argon2id$')).toBe(true);
    expect(await argon2.verify(stored, PASSWORD)).toBe(true);
    expect(typeof token).toBe('string');
  });

  it('signin returns user and token for correct credentials', async () => {
    const password = await argon2.hash(PASSWORD, HASH_OPTIONS);
    users.findByEmailWithPassword.mockResolvedValue({ id: 'u1', password });
    const result = await service.signin({ email: 'a@b.co', password: PASSWORD });
    expect(result.user.id).toBe('u1');
    expect(jwt.decode<{ sub: string }>(result.token).sub).toBe('u1');
  });

  it('gives the same 401 for unknown email and wrong password, and always runs argon2.verify', async () => {
    const verify = vi.spyOn(argon2, 'verify');
    const password = await argon2.hash(PASSWORD, HASH_OPTIONS);

    users.findByEmailWithPassword.mockResolvedValue({ id: 'u1', password });
    const wrong = await service.signin({ email: 'a@b.co', password: 'nope' }).catch((e: unknown) => e);
    users.findByEmailWithPassword.mockResolvedValue(null);
    const unknown = await service.signin({ email: 'x@b.co', password: PASSWORD }).catch((e: unknown) => e);

    expect(wrong).toBeInstanceOf(UnauthorizedException);
    expect(unknown).toBeInstanceOf(UnauthorizedException);
    expect((wrong as UnauthorizedException).getResponse()).toEqual((unknown as UnauthorizedException).getResponse());
    expect((unknown as UnauthorizedException).message).toBe('Invalid email or password');
    expect(verify).toHaveBeenCalledTimes(2);
  });
});
