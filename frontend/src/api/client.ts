import { getAuthHeaders } from '../auth/session.ts'
import { messages } from './messages.ts'

// The error body ASP.NET Core sends for every non-2xx response.
type ProblemDetails = {
  detail?: string
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string[]>

  constructor(
    status: number,
    message: string,
    errors: Record<string, string[]> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit,
  failMessage: string,
): Promise<T> {
  const headers = new Headers(init.headers)
  for (const [name, value] of Object.entries(await getAuthHeaders())) {
    headers.set(name, value)
  }
  // JSON bodies only: FormData needs the multipart header the browser sets.
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(path, { ...init, headers })
  if (!response.ok) {
    const problem = await readProblem(response)
    const detail = problem?.detail
    throw new ApiError(
      response.status,
      // hasOwn, so a detail like "constructor" doesn't pick up an inherited Object method.
      (detail && Object.hasOwn(messages, detail) ? messages[detail] : detail) ??
        failMessage,
      problem?.errors,
    )
  }
  // 204 No Content has no body; callers of such endpoints get null.
  return JSON.parse((await response.text()) || 'null')
}

async function readProblem(response: Response): Promise<ProblemDetails | null> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

// Mirrors PagedResultDto in the backend.
export type PagedResult<T> = {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}
