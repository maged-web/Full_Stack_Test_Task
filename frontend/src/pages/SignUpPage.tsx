import { Link } from 'react-router-dom'
import { SignUpForm } from '../features/auth/SignUpForm.tsx'

export function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-xl font-semibold text-slate-900">Sign up</h1>
        <SignUpForm />
        <p className="mt-4 text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-slate-900 underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
