import {
  InteractionRequiredAuthError,
  PublicClientApplication,
} from '@azure/msal-browser'
import { config } from '../config.ts'

// Who is signed in, for both modes: Entra ID (MSAL) or the dev header with a seeded user.

const devUserKey = 'viko-library.dev-user'

// localStorage can throw (blocked storage, private mode); then dev sign-in lasts until reload.
function readStoredDevUser() {
  try {
    return localStorage.getItem(devUserKey)
  } catch {
    return null
  }
}

let devUser = readStoredDevUser()

export function setDevUser(externalId: string | null) {
  devUser = externalId
  try {
    if (externalId) {
      localStorage.setItem(devUserKey, externalId)
    } else {
      localStorage.removeItem(devUserKey)
    }
  } catch {
    // Kept in memory only.
  }
}

const entra = config.entra && {
  scopes: [config.entra.apiScope],
  msal: new PublicClientApplication({
    auth: {
      clientId: config.entra.clientId,
      // Multi-tenant: any work account can reach Microsoft's sign-in; the API decides which tenants get in.
      authority: 'https://login.microsoftonline.com/organizations',
      redirectUri: window.location.origin,
      postLogoutRedirectUri: window.location.origin,
    },
  }),
}

let entraReady: Promise<void> | undefined

// Runs once: finishes a sign-in redirect that brought the user back to the app.
function initEntra() {
  entraReady ??= (async () => {
    if (!entra) return
    await entra.msal.initialize()
    const result = await entra.msal.handleRedirectPromise()
    const account = result?.account ?? entra.msal.getAllAccounts()[0]
    entra.msal.setActiveAccount(account ?? null)
  })()
  return entraReady
}

export async function isSignedIn() {
  if (!entra) return devUser !== null
  await initEntra()
  return entra.msal.getActiveAccount() !== null
}

// Entra navigates away to Microsoft; dev sign-in takes effect immediately.
export async function signIn(devExternalId?: string) {
  if (!entra) {
    setDevUser(devExternalId ?? null)
    return
  }
  await initEntra()
  await entra.msal.loginRedirect({
    scopes: entra.scopes,
    prompt: 'select_account',
  })
}

export async function signOut() {
  if (!entra) {
    setDevUser(null)
    return
  }
  await initEntra()
  await entra.msal.logoutRedirect()
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!entra) {
    return devUser ? { 'X-Dev-User': devUser } : {}
  }

  await initEntra()
  const account = entra.msal.getActiveAccount()
  if (!account) return {}
  try {
    const result = await entra.msal.acquireTokenSilent({
      scopes: entra.scopes,
      account,
    })
    return { Authorization: `Bearer ${result.accessToken}` }
  } catch (err) {
    // The Microsoft session expired or consent changed: sign in again.
    if (err instanceof InteractionRequiredAuthError) {
      await entra.msal.acquireTokenRedirect({ scopes: entra.scopes, account })
    }
    throw err
  }
}
