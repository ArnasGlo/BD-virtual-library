import { afterEach, expect, test, vi } from 'vitest'
import { setDevUser } from '../auth/session.ts'
import { ApiError, apiFetch } from './client.ts'
import { messages } from './messages.ts'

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
      { detail: 'Some text the backend sent.', errors: { role: ['Required'] } },
      { status: 409 },
    ),
  )

  const request = apiFetch('/api/users', {}, 'failed')

  await expect(request).rejects.toBeInstanceOf(ApiError)
  await expect(request).rejects.toMatchObject({
    status: 409,
    message: 'Some text the backend sent.',
    errors: { role: ['Required'] },
  })
})

test('translates a backend message key into Lithuanian', async () => {
  stubFetch(Response.json({ detail: 'holds.limitReached' }, { status: 409 }))

  await expect(apiFetch('/api/reservations', {}, 'failed')).rejects.toThrow(
    messages['holds.limitReached'],
  )
})

test('does not treat inherited object names as message keys', async () => {
  stubFetch(Response.json({ detail: 'constructor' }, { status: 409 }))

  await expect(apiFetch('/api/a', {}, 'failed')).rejects.toThrow(
    /^constructor$/,
  )
})

test('falls back to the given message when the error has no body', async () => {
  stubFetch(new Response(null, { status: 502 }))

  await expect(apiFetch('/api/me', {}, 'Nepavyko.')).rejects.toThrow(
    'Nepavyko.',
  )
})

test('returns null for 204 No Content', async () => {
  stubFetch(new Response(null, { status: 204 }))

  await expect(
    apiFetch('/api/users/1/role', { method: 'PUT', body: '{}' }, 'failed'),
  ).resolves.toBeNull()
})

test('sets the JSON content type only for JSON bodies', async () => {
  const fetchMock = stubFetch(new Response(null, { status: 204 }))

  await apiFetch('/api/a', { method: 'PUT', body: '{}' }, 'failed')
  await apiFetch('/api/b', { method: 'POST', body: new FormData() }, 'failed')

  const jsonHeaders: Headers = fetchMock.mock.calls[0][1].headers
  const formHeaders: Headers = fetchMock.mock.calls[1][1].headers
  expect(jsonHeaders.get('Content-Type')).toBe('application/json')
  expect(formHeaders.has('Content-Type')).toBe(false)
})
