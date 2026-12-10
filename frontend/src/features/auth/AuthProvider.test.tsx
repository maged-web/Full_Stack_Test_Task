import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider.tsx'
import { useAuth } from './useAuth.ts'

function Probe() {
  const { status, user } = useAuth()
  return <div data-testid="probe">{status}:{user?.email ?? ''}</div>
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AuthProvider', () => {
  it('starts as loading', () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})))
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    expect(screen.getByTestId('probe').textContent).toBe('loading:')
  })

  it('becomes authenticated when /me returns 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ user: { id: '1', email: 'a@b.co', name: 'A', createdAt: 'now' } }), {
          status: 200,
        }),
      ),
    )
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('authenticated:a@b.co'))
  })

  it('becomes unauthenticated when /me returns 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ statusCode: 401, message: 'nope', error: 'Unauthorized' }), { status: 401 }),
      ),
    )
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('unauthenticated:'))
  })

  it('logout becomes unauthenticated even when the request fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: { id: '1', email: 'a@b.co', name: 'A', createdAt: 'now' } }), {
          status: 200,
        }),
      )
      .mockRejectedValueOnce(new TypeError('network down'))
    vi.stubGlobal('fetch', fetchMock)

    function LogoutProbe() {
      const { status, logout } = useAuth()
      return (
        <div>
          <div data-testid="probe">{status}</div>
          <button onClick={() => void logout().catch(() => {})}>logout</button>
        </div>
      )
    }

    render(
      <AuthProvider>
        <LogoutProbe />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('authenticated'))

    await act(async () => {
      screen.getByRole('button', { name: 'logout' }).click()
    })

    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('unauthenticated'))
  })
})
