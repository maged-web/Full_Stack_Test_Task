export class ApiError extends Error {
  readonly status: number
  readonly messages: string[]

  constructor(status: number, messages: string[]) {
    super(messages[0] ?? 'Request failed')
    this.name = 'ApiError'
    this.status = status
    this.messages = messages
  }
}

export function getErrorMessage(err: unknown): string | string[] {
  if (!(err instanceof ApiError)) {
    return "Something went wrong. Please try again later."
  }

  switch (err.status) {
    case 0:
      return "Can't reach the server. Check your connection."
    case 400:
      return err.messages
    case 401:
      return err.messages[0] ?? 'Invalid email or password'
    case 409:
      return 'An account with this email already exists.'
    case 429:
      return 'Too many attempts. Please wait a minute and try again.'
    default:
      return "Something went wrong. Please try again later."
  }
}
