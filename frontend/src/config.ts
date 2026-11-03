// The only place VITE_* variables are read.

type AuthMode = 'dev' | 'entra'

// Dev sign-in exists only under `npm run dev`; a production build always uses Entra ID.
const authMode: AuthMode =
  import.meta.env.DEV && import.meta.env.VITE_AUTH_MODE !== 'entra'
    ? 'dev'
    : 'entra'

export const config = { authMode }
