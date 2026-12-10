import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SignupDto } from './signup.dto.js';

const valid = { email: 'a@b.co', name: 'Alice', password: 'Passw0rd!' };

async function check(input: Record<string, unknown>) {
  const dto = plainToInstance(SignupDto, { ...valid, ...input });
  return { dto, errors: await validate(dto) };
}
const failedFields = (errors: { property: string }[]) => errors.map((e) => e.property);

describe('SignupDto', () => {
  it('accepts a valid body', async () => {
    expect((await check({})).errors).toHaveLength(0);
  });

  it.each([
    ['no letter', '12345678!'],
    ['no digit', 'Password!'],
    ['no special char', 'Passw0rdx'],
    ['7 chars', 'Pa0!xyz'],
    ['65 chars', 'Pa0!' + 'x'.repeat(61)],
  ])('rejects password with %s', async (_label, password) => {
    expect(failedFields((await check({ password })).errors)).toEqual(['password']);
  });

  it('accepts 8 and 64 char passwords', async () => {
    expect((await check({ password: 'Pa0!xxxx' })).errors).toHaveLength(0);
    expect((await check({ password: 'Pa0!' + 'x'.repeat(60) })).errors).toHaveLength(0);
  });

  it('trims the name then checks 3-50 chars', async () => {
    const ok = await check({ name: '  Bob  ' });
    expect(ok.dto.name).toBe('Bob');
    expect(ok.errors).toHaveLength(0);
    expect(failedFields((await check({ name: '  ab  ' })).errors)).toEqual(['name']);
    expect(failedFields((await check({ name: 'x'.repeat(51) })).errors)).toEqual(['name']);
  });

  it('trims and lowercases the email', async () => {
    const { dto, errors } = await check({ email: '  Alice@Example.COM ' });
    expect(dto.email).toBe('alice@example.com');
    expect(errors).toHaveLength(0);
  });

  it('rejects an email over 254 chars', async () => {
    const email = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.com`;
    expect(email.length).toBeGreaterThan(254);
    expect(failedFields((await check({ email })).errors)).toContain('email');
  });
});
