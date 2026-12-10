import { describe, expect, it } from 'vitest'
import { signinSchema, signupSchema } from './schemas.ts'

const valid = { email: 'a@b.co', name: 'Alice', password: 'Passw0rd!' }

describe('signupSchema', () => {
  it('accepts a valid body', () => {
    expect(signupSchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    ['no letter', '12345678!'],
    ['no digit', 'Password!'],
    ['no special char', 'Passw0rdx'],
    ['7 chars', 'Pa0!xyz'],
    ['65 chars', 'Pa0!' + 'x'.repeat(61)],
  ])('rejects password with %s', (_label, password) => {
    const result = signupSchema.safeParse({ ...valid, password })
    expect(result.success).toBe(false)
  })

  it('accepts 8 and 64 char passwords', () => {
    expect(signupSchema.safeParse({ ...valid, password: 'Pa0!xxxx' }).success).toBe(true)
    expect(signupSchema.safeParse({ ...valid, password: 'Pa0!' + 'x'.repeat(60) }).success).toBe(true)
  })

  it('trims the name then checks 3-50 chars', () => {
    const ok = signupSchema.safeParse({ ...valid, name: '  Bob  ' })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.name).toBe('Bob')

    expect(signupSchema.safeParse({ ...valid, name: '  ab  ' }).success).toBe(false)
    expect(signupSchema.safeParse({ ...valid, name: 'x'.repeat(51) }).success).toBe(false)
  })

  it('trims and lowercases the email', () => {
    const result = signupSchema.safeParse({ ...valid, email: '  Alice@Example.COM ' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.email).toBe('alice@example.com')
  })

  it('rejects an email over 254 chars', () => {
    const email = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.com`
    expect(email.length).toBeGreaterThan(254)
    expect(signupSchema.safeParse({ ...valid, email }).success).toBe(false)
  })
})

describe('signinSchema', () => {
  it('accepts a weak non-empty password', () => {
    expect(signinSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true)
  })

  it('rejects an empty password', () => {
    expect(signinSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false)
  })
})
