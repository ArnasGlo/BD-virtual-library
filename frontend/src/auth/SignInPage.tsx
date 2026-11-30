import { useTranslation } from 'react-i18next'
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
import { useLabels } from '../i18n/useLabels.ts'

type SignInPageProps = {
  onSignIn: (devExternalId?: string) => void
  error?: string
}

function SignInPage({ onSignIn, error }: SignInPageProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'signInPage' })
  const labels = useLabels()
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
            {t('title')}
          </Title>
          {error && <Alert color="red">{error}</Alert>}
          {config.authMode === 'entra' ? (
            <>
              <Text c="dimmed" size="sm">
                {t('signInHint')}
              </Text>
              <Button onClick={() => onSignIn()}>{t('signIn')}</Button>
            </>
          ) : (
            <>
              <Text c="dimmed" size="sm">
                {t('devHint')}
              </Text>
              {devUsers.map((user) => (
                <Button
                  key={user.externalId}
                  variant="default"
                  justify="space-between"
                  rightSection={
                    <Text span size="xs" c="dimmed">
                      {labels.role(user.role)}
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
