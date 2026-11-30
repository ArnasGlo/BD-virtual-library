import {
  Alert,
  Button,
  Center,
  Group,
  Image,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import logo from '../assets/viko-logo.jpg'
import { config } from '../config.ts'
import LanguageSwitch from '../i18n/LanguageSwitch.tsx'
import { devUsers } from './devUsers.ts'
import { roleLabels } from './roleLabels.ts'

const text = {
  title: 'VIKO biblioteka',
  signIn: 'Prisijungti su Microsoft',
  signInHint: 'Prisijunkite su VIKO Microsoft 365 paskyra.',
  devHint: 'Kūrimo režimas: pasirinkite naudotoją.',
}

type SignInPageProps = {
  onSignIn: (devExternalId?: string) => void
  error?: string
}

function SignInPage({ onSignIn, error }: SignInPageProps) {
  return (
    <Center mih="100vh" p="md">
      <Paper withBorder shadow="sm" p="xl" w="100%" maw={400}>
        <Stack>
          <Group justify="space-between" align="flex-start">
            <Image
              src={logo}
              alt="Vilniaus kolegija"
              w={64}
              h={64}
              radius="sm"
            />
            <LanguageSwitch />
          </Group>
          <Title order={1} size="h2">
            {text.title}
          </Title>
          {error && <Alert color="red">{error}</Alert>}
          {config.authMode === 'entra' ? (
            <>
              <Text c="dimmed" size="sm">
                {text.signInHint}
              </Text>
              <Button onClick={() => onSignIn()}>{text.signIn}</Button>
            </>
          ) : (
            <>
              <Text c="dimmed" size="sm">
                {text.devHint}
              </Text>
              {devUsers.map((user) => (
                <Button
                  key={user.externalId}
                  variant="default"
                  justify="space-between"
                  rightSection={
                    <Text span size="xs" c="dimmed">
                      {roleLabels[user.role]}
                    </Text>
                  }
                  onClick={() => onSignIn(user.externalId)}
                >
                  {user.name}
                </Button>
              ))}
            </>
          )}
        </Stack>
      </Paper>
    </Center>
  )
}

export default SignInPage
