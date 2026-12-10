import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../features/auth/AuthProvider.tsx'
import { ProtectedRoute } from '../components/ProtectedRoute.tsx'
import { WelcomePage } from './WelcomePage.tsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderPage() {
  const fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/users/me') {
      return new Response(
        JSON.stringify({ user: { id: '1', email: 'alice@example.com', name: 'Alice', createdAt: 'now' } }),
        { status: 200 },
      )
    }
    if (url === '/api/auth/logout') {
      return new Response(null, { status: 204 })
    }
    throw new Error(`unexpected fetch: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)

  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<WelcomePage />} />
          </Route>
          <Route path="/signin" element={<div>signin page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )

  return fetchMock
}

describe('WelcomePage', () => {
  it('renders the exact welcome text and the user name on a separate line', async () => {
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Welcome to the application.' })).toBeInTheDocument()
    expect(screen.getByText('Signed in as Alice (alice@example.com)')).toBeInTheDocument()
  })

  it('logout calls the API and leads to /signin', async () => {
    const fetchMock = renderPage()
    await screen.findByRole('heading', { name: 'Welcome to the application.' })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Logout' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', expect.anything()))
    expect(await screen.findByText('signin page')).toBeInTheDocument()
  })
})
