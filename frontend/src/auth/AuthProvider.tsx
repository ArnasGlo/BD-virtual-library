import { Center, Loader } from '@mantine/core'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { getMe } from '../api/users.ts'
import { useApiData } from '../hooks/useApiData.ts'
import { getDevUser, setDevUser } from './session.ts'
import SignInPage from './SignInPage.tsx'
import { AuthContext } from './useAuth.ts'

type AuthProviderProps = {
  children: ReactNode
}

// Renders the app only for a signed-in user whose profile has loaded; the first /api/me call creates the profile.
function AuthProvider({ children }: AuthProviderProps) {
  const [externalId, setExternalId] = useState(getDevUser)
  const { data: user, error } = useApiData(
    (signal) => (externalId ? getMe(signal) : Promise.resolve(null)),
    [externalId],
  )

  const signIn = (id: string) => {
    setDevUser(id)
    setExternalId(id)
  }
  const signOut = () => {
    setDevUser(null)
    setExternalId(null)
  }

  if (!externalId || error) {
    return <SignInPage onSignIn={signIn} error={error?.message} />
  }
  if (!user) {
    return (
      <Center mih="100vh">
        <Loader />
      </Center>
    )
  }
  return <AuthContext value={{ user, signOut }}>{children}</AuthContext>
}

export default AuthProvider
