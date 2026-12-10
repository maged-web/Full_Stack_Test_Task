import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/errors.ts'
import { FormAlert } from '../../components/FormAlert.tsx'
import { FormField } from '../../components/FormField.tsx'
import { signinSchema, type SigninInput } from './schemas.ts'
import { useAuth } from './useAuth.ts'

export function SignInForm() {
  const { signin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SigninInput>({ resolver: zodResolver(signinSchema) })

  async function onSubmit(data: SigninInput) {
    try {
      await signin(data)
      const from = (location.state as { from?: Location })?.from
      await navigate(from?.pathname ?? '/', { replace: true })
    } catch (err) {
      const message = getErrorMessage(err)
      setError('root.server', { message: Array.isArray(message) ? message.join(' ') : message })
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {errors.root?.server?.message && <FormAlert message={errors.root.server.message} />}
      <FormField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        Sign in
      </button>
    </form>
  )
}
