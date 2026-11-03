// The only place VITE_* variables are read.

type AuthMode = 'dev' | 'entra'

// Dev sign-in exists only under `npm run dev`; a production build always uses Entra ID.
const authMode: AuthMode =
  import.meta.env.DEV && import.meta.env.VITE_AUTH_MODE !== 'entra'
    ? 'dev'
    : 'entra'

// Vite replaces only statically written names, so each value is passed in, not looked up by key.
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`${name} is not set (see frontend/.env.example).`)
  }
  return value
}

// Public identifiers of the Entra app registrations, not secrets.
const entra =
  authMode === 'entra'
    ? {
        clientId: required(
          'VITE_ENTRA_CLIENT_ID',
          import.meta.env.VITE_ENTRA_CLIENT_ID,
        ),
        apiScope: required(
          'VITE_ENTRA_API_SCOPE',
          import.meta.env.VITE_ENTRA_API_SCOPE,
        ),
      }
    : null

export const config = { authMode, entra }
