import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../features/auth/useAuth.ts'
import { Spinner } from './Spinner.tsx'

export function GuestRoute() {
  const { status } = useAuth()

  if (status === 'loading') {
    return <Spinner />
  }

  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
