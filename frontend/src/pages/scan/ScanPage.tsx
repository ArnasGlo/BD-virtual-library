import { Alert, Badge, Button, Group, Paper, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../../api/client.ts'
import { scanCopy } from '../../api/copies.ts'
import type { CopyScan, CopyState } from '../../api/copies.ts'
import { borrow, returnCopy } from '../../api/loans.ts'
import type { Loan } from '../../api/loans.ts'
import BookCover from '../../components/BookCover.tsx'
import QrScanner from '../../components/QrScanner.tsx'
import { formatDateTime } from '../../components/formatDateTime.ts'
import classes from './ScanPage.module.css'

const text = {
  title: 'Skenuoti QR',
  intro:
    'Nuskenuokite QR kodą ant knygos lipduko: galėsite knygą pasiskolinti arba grąžinti.',
  failed: 'Nepavyko',
  branch: 'Padalinys',
  returnTo: 'Grąžinkite į',
  borrow: 'Pasiskolinti',
  return: 'Grąžinti',
  scanAnother: 'Skenuoti kitą',
  borrowed: 'Knyga pasiskolinta',
  dueBy: (dueAt: string) => `Grąžinkite iki ${dueAt}.`,
  returned: 'Knyga grąžinta',
  returnedBody:
    'Padėkite knygą į grąžinimo vietą. Bibliotekininkas patvirtins grąžinimą; iki tol už knygą atsakote jūs.',
}

const stateLabels: Record<CopyState, string> = {
  Available: 'Laisva',
  Reserved: 'Rezervuota',
  Borrowed: 'Paskolinta',
  Overdue: 'Vėluoja',
  ReturnPending: 'Laukia patvirtinimo',
  Lost: 'Prarasta',
}

// Why there is no button. Available never lands here: a free copy can always be offered for borrowing.
const unavailableReasons: Record<CopyState, string> = {
  Available: '',
  Reserved: 'Šis egzempliorius rezervuotas kitam skaitytojui.',
  Borrowed: 'Šis egzempliorius paskolintas kitam skaitytojui.',
  Overdue: 'Šis egzempliorius paskolintas kitam skaitytojui.',
  ReturnPending:
    'Šis egzempliorius grąžintas ir laukia bibliotekininko patvirtinimo.',
  Lost: 'Šis egzempliorius pažymėtas kaip prarastas. Kreipkitės į bibliotekininką.',
}

type Step =
  | { kind: 'scan' }
  | { kind: 'copy'; code: string; copy: CopyScan }
  | { kind: 'done'; returned: boolean; loan: Loan }

// Scan → see the book and what you can do → borrow or return. The backend decides the offered action.
function ScanPage() {
  const [step, setStep] = useState<Step>({ kind: 'scan' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCode(code: string) {
    setBusy(true)
    setError(null)
    try {
      setStep({ kind: 'copy', code, copy: await scanCopy(code) })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function handleAction(code: string, copy: CopyScan) {
    setBusy(true)
    setError(null)
    const returning = copy.action === 'Return'
    try {
      const loan = returning ? await returnCopy(code) : await borrow(code)
      setStep({ kind: 'done', returned: returning, loan })
    } catch (err) {
      setError((err as Error).message)
      // The copy changed meanwhile (someone else took it): show its real state instead of a stale button.
      if (err instanceof ApiError && err.status === 409) {
        await refreshCopy(code)
      }
    } finally {
      setBusy(false)
    }
  }

  async function refreshCopy(code: string) {
    try {
      setStep({ kind: 'copy', code, copy: await scanCopy(code) })
    } catch {
      // The error from the action is already on screen.
    }
  }

  function scanAnother() {
    setError(null)
    setStep({ kind: 'scan' })
  }

  return (
    <div className={classes.root}>
      <Title order={1} mb="sm">
        {text.title}
      </Title>
      <Text c="dimmed" mb="xl">
        {text.intro}
      </Text>
      {error && (
        <Alert color="red" title={text.failed} mb="md">
          {error}
        </Alert>
      )}
      {step.kind === 'scan' && <QrScanner onCode={handleCode} busy={busy} />}
      {step.kind === 'copy' && (
        <Paper withBorder radius="md" p="lg">
          <div className={classes.book}>
            <BookCover
              coverUrl={step.copy.coverUrl}
              className={classes.cover}
            />
            <div>
              <Text fw={600}>{step.copy.title}</Text>
              <Text size="sm" c="dimmed">
                {step.copy.author}
              </Text>
              <Text size="sm" mt="sm">
                {step.copy.action === 'Return' ? text.returnTo : text.branch}:{' '}
                <strong>{step.copy.branchNameLt}</strong>
              </Text>
              <Badge variant="light" mt="sm">
                {stateLabels[step.copy.state]}
              </Badge>
            </div>
          </div>
          {step.copy.action === 'None' && (
            <Text size="sm" mt="md">
              {unavailableReasons[step.copy.state]}
            </Text>
          )}
          <Group mt="lg">
            {step.copy.action !== 'None' && (
              <Button
                loading={busy}
                onClick={() => handleAction(step.code, step.copy)}
              >
                {step.copy.action === 'Return' ? text.return : text.borrow}
              </Button>
            )}
            <Button variant="default" onClick={scanAnother} disabled={busy}>
              {text.scanAnother}
            </Button>
          </Group>
        </Paper>
      )}
      {step.kind === 'done' && (
        <>
          <Alert
            color="green"
            title={step.returned ? text.returned : text.borrowed}
          >
            <Text size="sm">
              {step.returned
                ? text.returnedBody
                : text.dueBy(formatDateTime(step.loan.dueAt))}
            </Text>
            <Text size="sm" mt="xs">
              {text.returnTo}: <strong>{step.loan.branchNameLt}</strong>
            </Text>
          </Alert>
          <Button variant="default" mt="lg" onClick={scanAnother}>
            {text.scanAnother}
          </Button>
        </>
      )}
    </div>
  )
}

export default ScanPage
