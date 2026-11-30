import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import { Button, Checkbox, Group, Modal, Stack, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { MdQrCode2 } from 'react-icons/md'
import { useNavigate } from 'react-router'
import type { BranchCopies } from '../../api/books.ts'

type QrLabelsButtonProps = {
  bookId: number
  // Only branches that hold the book; counts leave Lost copies out, as the labels do.
  branches: BranchCopies[]
}

// Staff only (the page checks the role; the API enforces it).
function QrLabelsButton({ bookId, branches }: QrLabelsButtonProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'qrLabelsButton' })
  const [opened, { open, close }] = useDisclosure(false)

  return (
    <>
      <Button
        variant="outline"
        fullWidth
        mt="md"
        leftSection={<MdQrCode2 size={18} aria-hidden="true" />}
        onClick={open}
      >
        {t('open')}
      </Button>
      <Modal
        opened={opened}
        onClose={close}
        title={t('title')}
        centered
        closeButtonProps={{ 'aria-label': t('close') }}
      >
        {/* Mounted only while open, so the choice starts from "all" each time. */}
        <BranchChoice bookId={bookId} branches={branches} onCancel={close} />
      </Modal>
    </>
  )
}

type BranchChoiceProps = QrLabelsButtonProps & { onCancel: () => void }

function BranchChoice({ bookId, branches, onCancel }: BranchChoiceProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'qrLabelsButton' })
  const localized = useLocalized()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState(() =>
    branches.map((b) => String(b.branchId)),
  )

  const handleGenerate = () => {
    const query = new URLSearchParams(chosen.map((id) => ['branch', id]))
    navigate(`/books/${bookId}/labels?${query}`)
  }

  return (
    <>
      <Text size="sm">{t('hint')}</Text>
      <Checkbox.Group value={chosen} onChange={setChosen} mt="md">
        <Stack gap="sm">
          {branches.map((b) => (
            <Checkbox
              key={b.branchId}
              value={String(b.branchId)}
              label={`${localized(b.nameLt, b.nameEn)} · ${t('copies', { n: b.totalCopies })}`}
            />
          ))}
        </Stack>
      </Checkbox.Group>
      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={onCancel}>
          {t('cancel')}
        </Button>
        <Button onClick={handleGenerate} disabled={chosen.length === 0}>
          {t('generate')}
        </Button>
      </Group>
    </>
  )
}

export default QrLabelsButton
