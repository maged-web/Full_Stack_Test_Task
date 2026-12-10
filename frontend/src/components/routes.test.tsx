import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthContext, type AuthContextValue } from '../features/auth/useAuth.ts'
import { GuestRoute } from './GuestRoute.tsx'
import { ProtectedRoute } from './ProtectedRoute.tsx'

const noop = {
  signup: async () => {},
  signin: async () => {},
  logout: async () => {},
}

function withAuth(
  value: Partial<AuthContextValue> & { status: AuthContextValue['status'] },
  children: ReactNode,
) {
  return (
    <AuthContext.Provider value={{ user: null, ...noop, ...value } as AuthContextValue}>
      {children}
    </AuthContext.Provider>
  )
}

describe('ProtectedRoute', () => {
  function renderProtected(status: AuthContextValue['status']) {
    return render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={withAuth({ status }, <ProtectedRoute />)}>
            <Route path="/" element={<div>welcome page</div>} />
          </Route>
          <Route path="/signin" element={<div>signin page</div>} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('shows the spinner while loading, with no redirect', () => {
    renderProtected('loading')
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('signin page')).not.toBeInTheDocument()
  })

  it('redirects to /signin when unauthenticated', () => {
    renderProtected('unauthenticated')
    expect(screen.getByText('signin page')).toBeInTheDocument()
  })

  it('renders the child when authenticated', () => {
    renderProtected('authenticated')
    expect(screen.getByText('welcome page')).toBeInTheDocument()
  })
})

describe('GuestRoute', () => {
  it('redirects to / when authenticated', () => {
    render(
      <MemoryRouter initialEntries={['/signin']}>
        <Routes>
          <Route element={withAuth({ status: 'authenticated' }, <GuestRoute />)}>
            <Route path="/signin" element={<div>signin page</div>} />
          </Route>
          <Route path="/" element={<div>welcome page</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('welcome page')).toBeInTheDocument()
  })
})
