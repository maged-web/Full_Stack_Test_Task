import { useEffect, useState, type ReactNode } from 'react'
import * as authApi from '../../api/auth.ts'
import { AuthContext, type AuthState } from './useAuth.ts'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  useEffect(() => {
    const controller = new AbortController()

    authApi
      .me(controller.signal)
      .then(({ user }) => setState({ status: 'authenticated', user }))
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ status: 'unauthenticated', user: null })
        }
      })

    return () => controller.abort()
  }, [])

  async function signup(input: { email: string; name: string; password: string }) {
    const { user } = await authApi.signup(input)
    setState({ status: 'authenticated', user })
  }

  async function signin(input: { email: string; password: string }) {
    const { user } = await authApi.signin(input)
    setState({ status: 'authenticated', user })
  }

  async function logout() {
    try {
      await authApi.logout()
    } finally {
      setState({ status: 'unauthenticated', user: null })
    }
  }

  return (
    <AuthContext.Provider value={{ ...state, signup, signin, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
