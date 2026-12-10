import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { ApiError, getErrorMessage } from '../../api/errors.ts'
import { FormAlert } from '../../components/FormAlert.tsx'
import { FormField } from '../../components/FormField.tsx'
import { signupSchema, type SignupInput } from './schemas.ts'
import { useAuth } from './useAuth.ts'

export function SignUpForm() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({ resolver: zodResolver(signupSchema) })

  async function onSubmit(data: SignupInput) {
    try {
      await signup(data)
      await navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('email', { message: 'An account with this email already exists.' })
        return
      }
      const message = getErrorMessage(err)
      setError('root.server', { message: Array.isArray(message) ? message.join(' ') : message })
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {errors.root?.server?.message && <FormAlert message={errors.root.server.message} />}
      <FormField
        id="name"
        label="Name"
        type="text"
        autoComplete="name"
        error={errors.name?.message}
        {...register('name')}
      />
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
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        Sign up
      </button>
    </form>
  )
}
