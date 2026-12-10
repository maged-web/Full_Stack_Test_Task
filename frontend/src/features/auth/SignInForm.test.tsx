import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider.tsx'
import { SignInForm } from './SignInForm.tsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderForm(signinResponse: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/users/me') {
      return new Response(JSON.stringify({ statusCode: 401, message: 'nope', error: 'Unauthorized' }), { status: 401 })
    }
    if (url === '/api/auth/signin') {
      return signinResponse()
    }
    throw new Error(`unexpected fetch: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)

  render(
    <MemoryRouter initialEntries={['/signin']}>
      <AuthProvider>
        <Routes>
          <Route path="/signin" element={<SignInForm />} />
          <Route path="/" element={<div>welcome page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )

  return fetchMock
}

async function submit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'alice@example.com')
  await user.type(screen.getByLabelText('Password'), 'whatever')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('SignInForm', () => {
  it('shows "Invalid email or password" on a 401', async () => {
    const fetchMock = renderForm(
      () => new Response(JSON.stringify({ statusCode: 401, message: 'Invalid email or password', error: 'Unauthorized' }), { status: 401 }),
    )
    const user = userEvent.setup()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await submit(user)

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument()
  })

  it('shows the rate-limit message on a 429', async () => {
    const fetchMock = renderForm(
      () => new Response(JSON.stringify({ statusCode: 429, message: 'Too many requests', error: 'Too Many Requests' }), { status: 429 }),
    )
    const user = userEvent.setup()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await submit(user)

    expect(await screen.findByText('Too many attempts. Please wait a minute and try again.')).toBeInTheDocument()
  })

  it('disables the submit button while submitting', async () => {
    let resolveSignin: (() => void) | undefined
    const fetchMock = renderForm(
      () =>
        new Promise<Response>((resolve) => {
          resolveSignin = () =>
            resolve(
              new Response(
                JSON.stringify({ user: { id: '1', email: 'a@b.co', name: 'A', createdAt: 'now' } }),
                { status: 200 },
              ),
            )
        }),
    )

    const user = userEvent.setup()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    await submit(user)

    const button = screen.getByRole('button', { name: 'Sign in' })
    expect(button).toBeDisabled()

    resolveSignin?.()
    await screen.findByText('welcome page')
  })
})
