import { getAuthHeaders } from '../auth/session.ts'
import i18n from '../i18n/index.ts'
import type lt from '../i18n/lt.json'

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

// The message shown when the backend gives no known reason; translated when the error happens.
type FailMessageKey = `api.${keyof typeof lt.api}`

export async function apiFetch<T>(
  path: string,
  init: RequestInit,
  failMessage: FailMessageKey,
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
    throw new ApiError(
      response.status,
      errorMessage(problem?.detail, failMessage),
      problem?.errors,
    )
  }
  // 204 No Content has no body; callers of such endpoints get null.
  return JSON.parse((await response.text()) || 'null')
}

// A backend message key (ProblemDetails `detail`) in the current language; any other detail as it came.
function errorMessage(detail: string | undefined, failMessage: FailMessageKey) {
  if (detail && i18n.exists(`errors.${detail}`)) {
    return i18n.t(`errors.${detail}` as 'errors.users.notFound')
  }
  return detail ?? i18n.t(failMessage)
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
