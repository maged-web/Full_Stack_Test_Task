import { request } from './client.ts'

export interface User {
  id: string
  email: string
  name: string
  createdAt: string
}

interface UserEnvelope {
  user: User
}

export function signup(input: { email: string; name: string; password: string }): Promise<UserEnvelope> {
  return request<UserEnvelope>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function signin(input: { email: string; password: string }): Promise<UserEnvelope> {
  return request<UserEnvelope>('/auth/signin', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function logout(): Promise<void> {
  return request<void>('/auth/logout', { method: 'POST' })
}

export function me(signal?: AbortSignal): Promise<UserEnvelope> {
  return request<UserEnvelope>('/users/me', { signal })
}
