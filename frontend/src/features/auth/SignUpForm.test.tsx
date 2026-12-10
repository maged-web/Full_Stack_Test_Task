import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider.tsx'
import { SignUpForm } from './SignUpForm.tsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderForm() {
  return render(
    <MemoryRouter initialEntries={['/signup']}>
      <AuthProvider>
        <Routes>
          <Route path="/signup" element={<SignUpForm />} />
          <Route path="/" element={<div>welcome page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

function stubMeUnauthenticated(extra?: (url: string, init?: RequestInit) => Response | undefined) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const override = extra?.(url, init)
    if (override) return override
    return new Response(JSON.stringify({ statusCode: 401, message: 'nope', error: 'Unauthorized' }), { status: 401 })
  })
}

describe('SignUpForm', () => {
  it('shows field errors on an invalid submit and makes no fetch call', async () => {
    const fetchMock = stubMeUnauthenticated()
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderForm()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByText(/name must be at least/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('sends trimmed, lowercased email on a valid submit and succeeds', async () => {
    const fetchMock = stubMeUnauthenticated((url) => {
      if (url === '/api/auth/signup') {
        return new Response(
          JSON.stringify({ user: { id: '1', email: 'alice@example.com', name: 'Alice', createdAt: 'now' } }),
          { status: 201 },
        )
      }
      return undefined
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderForm()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await user.type(screen.getByLabelText('Name'), 'Alice')
    await user.type(screen.getByLabelText('Email'), '  Alice@Example.COM ')
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByText('welcome page')).toBeInTheDocument()

    const signupCall = fetchMock.mock.calls.find((c) => c[0] === '/api/auth/signup')
    expect(signupCall).toBeDefined()
    const body = JSON.parse((signupCall![1] as RequestInit).body as string)
    expect(body.email).toBe('alice@example.com')
  })

  it('shows an email field error on a 409', async () => {
    const fetchMock = stubMeUnauthenticated((url) => {
      if (url === '/api/auth/signup') {
        return new Response(
          JSON.stringify({ statusCode: 409, message: 'duplicate', error: 'Conflict' }),
          { status: 409 },
        )
      }
      return undefined
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderForm()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await user.type(screen.getByLabelText('Name'), 'Alice')
    await user.type(screen.getByLabelText('Email'), 'alice@example.com')
    await user.type(screen.getByLabelText('Password'), 'Passw0rd!')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument()
  })
})
