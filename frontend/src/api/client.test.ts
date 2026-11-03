import { afterEach, expect, test, vi } from 'vitest'
import { setDevUser } from '../auth/session.ts'
import { ApiError, apiFetch } from './client.ts'

afterEach(() => {
  setDevUser(null)
  vi.unstubAllGlobals()
})

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

test('sends the dev user header when signed in through dev sign-in', async () => {
  const fetchMock = stubFetch(Response.json({ ok: true }))
  setDevUser('dev-admin-1')

  await apiFetch('/api/me', {}, 'failed')

  const headers: Headers = fetchMock.mock.calls[0][1].headers
  expect(headers.get('X-Dev-User')).toBe('dev-admin-1')
})

test('throws ApiError with the ProblemDetails detail and errors', async () => {
  stubFetch(
    Response.json(
      { detail: 'users.cannotChangeOwnRole', errors: { role: ['Required'] } },
      { status: 409 },
    ),
  )

  const request = apiFetch('/api/users', {}, 'failed')

  await expect(request).rejects.toBeInstanceOf(ApiError)
  await expect(request).rejects.toMatchObject({
    status: 409,
    message: 'users.cannotChangeOwnRole',
    errors: { role: ['Required'] },
  })
})

test('falls back to the given message when the error has no body', async () => {
  stubFetch(new Response(null, { status: 502 }))

  await expect(apiFetch('/api/me', {}, 'Nepavyko.')).rejects.toThrow(
    'Nepavyko.',
  )
})
