import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import { Alert, Button, Group, Paper, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../../api/client.ts'
import { scanCopy } from '../../api/copies.ts'
import type { CopyScan } from '../../api/copies.ts'
import { borrow, returnCopy } from '../../api/loans.ts'
import type { Loan } from '../../api/loans.ts'
import BookCover from '../../components/BookCover.tsx'
import QrScanner from '../../components/QrScanner.tsx'
import StatusBadge from '../../components/StatusBadge.tsx'
import { copyStateLooks } from '../../components/statusLooks.ts'
import { formatDateTime } from '../../components/formatDateTime.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import classes from './ScanPage.module.css'

type Step =
  | { kind: 'scan' }
  | { kind: 'copy'; code: string; copy: CopyScan }
  | { kind: 'done'; returned: boolean; loan: Loan }

// Scan → see the book and what you can do → borrow or return. The backend decides the offered action.
function ScanPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'scanPage' })
  const labels = useLabels()
  const localized = useLocalized()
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
        {t('title')}
      </Title>
      <Text c="dimmed" mb="xl">
        {t('intro')}
      </Text>
      {error && (
        <Alert color="red" title={t('failed')} mb="md">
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
                {step.copy.action === 'Return' ? t('returnTo') : t('branch')}:{' '}
                <strong>
                  {localized(step.copy.branchNameLt, step.copy.branchNameEn)}
                </strong>
              </Text>
              <StatusBadge
                {...copyStateLooks[step.copy.state]}
                className={classes.state}
              >
                {labels.copyState(step.copy.state)}
              </StatusBadge>
            </div>
          </div>
          {step.copy.action === 'None' && (
            <Text size="sm" mt="md">
              {/* Why there is no button. Available never lands here: a free copy can always be offered for borrowing. */}
              {step.copy.state !== 'Available' &&
                t(`unavailable.${step.copy.state}`)}
            </Text>
          )}
          <Group mt="lg">
            {step.copy.action !== 'None' && (
              <Button
                loading={busy}
                onClick={() => handleAction(step.code, step.copy)}
              >
                {step.copy.action === 'Return' ? t('return') : t('borrow')}
              </Button>
            )}
            <Button variant="default" onClick={scanAnother} disabled={busy}>
              {t('scanAnother')}
            </Button>
          </Group>
        </Paper>
      )}
      {step.kind === 'done' && (
        <>
          <Alert
            color="green"
            title={step.returned ? t('returned') : t('borrowed')}
          >
            <Text size="sm">
              {step.returned
                ? t('returnedBody')
                : t('dueBy', { dueAt: formatDateTime(step.loan.dueAt) })}
            </Text>
            <Text size="sm" mt="xs">
              {t('returnTo')}:{' '}
              <strong>
                {localized(step.loan.branchNameLt, step.loan.branchNameEn)}
              </strong>
            </Text>
          </Alert>
          <Button variant="default" mt="lg" onClick={scanAnother}>
            {t('scanAnother')}
          </Button>
        </>
      )}
    </div>
  )
}

export default ScanPage
