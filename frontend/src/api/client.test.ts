import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from './client.ts'
import { ApiError } from './errors.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('request', () => {
  it('sends to /api/... with credentials and JSON headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await request('/auth/signin', { method: 'POST', body: '{}' })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/signin',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    )
  })

  it('returns the parsed body for a 2xx response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ a: 1 }), { status: 200 })))
    await expect(request('/x')).resolves.toEqual({ a: 1 })
  })

  it('returns undefined for a 204 response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    await expect(request('/x')).resolves.toBeUndefined()
  })

  it('throws an ApiError with normalized messages for an error JSON body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ statusCode: 400, message: ['bad'], error: 'Bad Request' }), { status: 400 }),
      ),
    )
    await expect(request('/x')).rejects.toMatchObject({ status: 400, messages: ['bad'] })
  })

  it('normalizes a single string message to an array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ statusCode: 401, message: 'nope', error: 'Unauthorized' }), { status: 401 }),
      ),
    )
    await expect(request('/x')).rejects.toMatchObject({ status: 401, messages: ['nope'] })
  })

  it('tolerates a non-JSON error body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502 })))
    const err: unknown = await request('/x').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(502)
  })

  it('maps a network failure to status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network down')))
    const err: unknown = await request('/x').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(0)
  })
})
