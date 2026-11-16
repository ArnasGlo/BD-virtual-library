import { apiFetch } from './client.ts'

// Mirrors BranchDto in the backend.
export type Branch = {
  id: number
  nameLt: string
  nameEn: string
  address: string
}

export function getBranches(signal?: AbortSignal) {
  return apiFetch<Branch[]>(
    '/api/branches',
    { signal },
    'Nepavyko įkelti padalinių.',
  )
}
