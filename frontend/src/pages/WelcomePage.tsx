import { useAuth } from '../features/auth/useAuth.ts'

export function WelcomePage() {
  const { user, logout } = useAuth()

  function handleLogout() {
    // ProtectedRoute redirects to /signin once the status flips to unauthenticated;
    // a failed request still clears local state (see AuthProvider.logout's finally).
    logout().catch(() => {})
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Welcome to the application.</h1>
        <p className="mt-2 text-sm text-slate-600">
          Signed in as {user?.name} ({user?.email})
        </p>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 w-full rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Logout
        </button>
      </div>
    </div>
  )
}
