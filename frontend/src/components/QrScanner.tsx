import { Alert, Button, Group, TextInput } from '@mantine/core'
import { Scanner } from '@yudiel/react-qr-scanner'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { isCopyCode, normalizeCode } from './copyCode.ts'
import classes from './QrScanner.module.css'

const text = {
  noCamera:
    'Kamera nepasiekiama. Įveskite kodą, užrašytą po QR kodu ant knygos lipduko.',
  notCopyCode: 'Tai ne bibliotekos egzemplioriaus QR kodas.',
  manualLabel: 'Arba įveskite kodą ranka',
  manualPlaceholder: 'XXXX-XXXX-XXXX-XXXX',
  manualInvalid: 'Kodą sudaro 16 raidžių ir skaitmenų.',
  submit: 'Tęsti',
}

type QrScannerProps = {
  // Called with a normalised copy code, from the camera or the text field.
  onCode: (code: string) => void
  busy: boolean
}

// The one place the camera library is used, so it can be swapped without touching the pages.
function QrScanner({ onCode, busy }: QrScannerProps) {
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
      setScanError(text.notCopyCode)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const code = normalizeCode(typed)
    if (isCopyCode(code)) {
      setTypedError(null)
      onCode(code)
    } else {
      setTypedError(text.manualInvalid)
    }
  }

  return (
    <div className={classes.root}>
      {cameraFailed ? (
        <Alert color="yellow">{text.noCamera}</Alert>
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
            label={text.manualLabel}
            placeholder={text.manualPlaceholder}
            value={typed}
            onChange={(event) => setTyped(event.currentTarget.value)}
            error={typedError}
            autoCapitalize="characters"
            autoComplete="off"
            className={classes.input}
          />
          <Button type="submit" loading={busy} className={classes.submit}>
            {text.submit}
          </Button>
        </Group>
      </form>
    </div>
  )
}

export default QrScanner
