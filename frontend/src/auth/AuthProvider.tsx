import { Center, Loader } from '@mantine/core'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { getMe } from '../api/users.ts'
import { useApiData } from '../hooks/useApiData.ts'
import { isSignedIn, signIn, signOut } from './session.ts'
import SignInPage from './SignInPage.tsx'
import { AuthContext } from './useAuth.ts'

type AuthProviderProps = {
  children: ReactNode
}

// Renders the app only for a signed-in user whose profile has loaded; the first /api/me call creates the profile.
function AuthProvider({ children }: AuthProviderProps) {
  // Bumped after a dev sign-in or sign-out so the profile reloads (Entra navigates away instead).
  const [sessionVersion, setSessionVersion] = useState(0)
  const {
    data: user,
    error,
    loading,
  } = useApiData(
    async (signal) => ((await isSignedIn()) ? getMe(signal) : null),
    [sessionVersion],
  )

  const handleSignIn = async (devExternalId?: string) => {
    await signIn(devExternalId)
    setSessionVersion((v) => v + 1)
  }
  const handleSignOut = async () => {
    await signOut()
    setSessionVersion((v) => v + 1)
  }

  if (loading) {
    return (
      <Center mih="100vh">
        <Loader />
      </Center>
    )
  }
  if (!user) {
    return <SignInPage onSignIn={handleSignIn} error={error?.message} />
  }
  return (
    <AuthContext value={{ user, signOut: handleSignOut }}>
      {children}
    </AuthContext>
  )
}

export default AuthProvider
