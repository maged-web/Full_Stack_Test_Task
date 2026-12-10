import { ApiError } from './errors.ts'

interface ErrorBody {
  statusCode: number
  message: string | string[]
  error: string
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError(0, ["Can't reach the server."])
  }

  if (!res.ok) {
    let messages: string[] = [res.statusText || 'Request failed']
    try {
      const body = (await res.json()) as ErrorBody
      messages = Array.isArray(body.message) ? body.message : [body.message]
    } catch {
      // body wasn't JSON (e.g. a proxy's HTML error page); keep the fallback.
    }
    throw new ApiError(res.status, messages)
  }

  if (res.status === 204) {
    return undefined as T
  }

  return (await res.json()) as T
}
