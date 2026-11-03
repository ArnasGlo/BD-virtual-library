import { config } from '../config.ts'

const devUserKey = 'viko-library.dev-user'

// localStorage can throw (blocked storage, private mode); then sign-in lasts until reload.
function readStoredDevUser() {
  try {
    return localStorage.getItem(devUserKey)
  } catch {
    return null
  }
}

let devUser = readStoredDevUser()

export function getDevUser() {
  return devUser
}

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

export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (config.authMode === 'dev' && devUser) {
    return { 'X-Dev-User': devUser }
  }
  return {}
}
