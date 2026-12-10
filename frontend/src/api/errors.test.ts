import { describe, expect, it } from 'vitest'
import { ApiError, getErrorMessage } from './errors.ts'

describe('getErrorMessage', () => {
  it('returns the message list for 400', () => {
    expect(getErrorMessage(new ApiError(400, ['a', 'b']))).toEqual(['a', 'b'])
  })

  it('returns the server message for 401', () => {
    expect(getErrorMessage(new ApiError(401, ['Invalid email or password']))).toBe('Invalid email or password')
  })

  it('returns a friendly message for 409', () => {
    expect(getErrorMessage(new ApiError(409, ['dup']))).toBe('An account with this email already exists.')
  })

  it('returns a rate-limit message for 429', () => {
    expect(getErrorMessage(new ApiError(429, ['x']))).toBe('Too many attempts. Please wait a minute and try again.')
  })

  it('returns a generic message for 500', () => {
    expect(getErrorMessage(new ApiError(500, ['x']))).toBe('Something went wrong. Please try again later.')
  })

  it('returns a connectivity message for status 0', () => {
    expect(getErrorMessage(new ApiError(0, ['x']))).toBe("Can't reach the server. Check your connection.")
  })
})
