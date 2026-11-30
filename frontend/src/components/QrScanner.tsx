import { useTranslation } from 'react-i18next'
import { Alert, Button, Group, TextInput } from '@mantine/core'
import { Scanner } from '@yudiel/react-qr-scanner'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { isCopyCode, normalizeCode } from './copyCode.ts'
import classes from './QrScanner.module.css'

type QrScannerProps = {
  // Called with a normalised copy code, from the camera or the text field.
  onCode: (code: string) => void
  busy: boolean
}

// The one place the camera library is used, so it can be swapped without touching the pages.
function QrScanner({ onCode, busy }: QrScannerProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'qrScanner' })
  // Denied permission, no camera, or a browser without camera access (http): typing the code still works.
  const [cameraFailed, setCameraFailed] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [typedError, setTypedError] = useState<string | null>(null)

  function handleScan(rawValue: string) {
    const code = normalizeCode(rawValue)
    if (isCopyCode(code)) {
      setScanError(null)
      onCode(code)
    } else {
      setScanError(t('notCopyCode'))
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const code = normalizeCode(typed)
    if (isCopyCode(code)) {
      setTypedError(null)
      onCode(code)
    } else {
      setTypedError(t('manualInvalid'))
    }
  }

  return (
    <div className={classes.root}>
      {cameraFailed ? (
        <Alert color="yellow">{t('noCamera')}</Alert>
      ) : (
        <div className={classes.camera}>
          <Scanner
            constraints={{ facingMode: 'environment' }}
            formats={['qr_code']}
            paused={busy}
            sound={false}
            onScan={(codes) => handleScan(codes[0]?.rawValue ?? '')}
            onError={() => setCameraFailed(true)}
          />
        </div>
      )}
      {scanError && (
        <Alert color="red" mt="sm">
          {scanError}
        </Alert>
      )}
      <form onSubmit={handleSubmit} className={classes.manual}>
        <Group align="flex-start" gap="sm">
          <TextInput
            label={t('manualLabel')}
            placeholder={t('manualPlaceholder')}
            value={typed}
            onChange={(event) => setTyped(event.currentTarget.value)}
            error={typedError}
            autoCapitalize="characters"
            autoComplete="off"
            className={classes.input}
          />
          <Button type="submit" loading={busy} className={classes.submit}>
            {t('submit')}
          </Button>
        </Group>
      </form>
    </div>
  )
}

export default QrScanner
