import { Button, Checkbox, Group, Modal, Stack, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { MdQrCode2 } from 'react-icons/md'
import { useNavigate } from 'react-router'
import type { BranchCopies } from '../../api/books.ts'

const text = {
  open: 'QR lipdukai',
  title: 'QR lipdukų spausdinimas',
  hint: 'Pasirinkite padalinius, kurių egzemplioriams spausdinti lipdukus.',
  copies: (n: number) => `${n} egz.`,
  cancel: 'Atšaukti',
  generate: 'Generuoti',
  close: 'Uždaryti',
}

type QrLabelsButtonProps = {
  bookId: number
  // Only branches that hold the book; counts leave Lost copies out, as the labels do.
  branches: BranchCopies[]
}

// Staff only (the page checks the role; the API enforces it).
function QrLabelsButton({ bookId, branches }: QrLabelsButtonProps) {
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
        {text.open}
      </Button>
      <Modal
        opened={opened}
        onClose={close}
        title={text.title}
        centered
        closeButtonProps={{ 'aria-label': text.close }}
      >
        {/* Mounted only while open, so the choice starts from "all" each time. */}
        <BranchChoice bookId={bookId} branches={branches} onCancel={close} />
      </Modal>
    </>
  )
}

type BranchChoiceProps = QrLabelsButtonProps & { onCancel: () => void }

function BranchChoice({ bookId, branches, onCancel }: BranchChoiceProps) {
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
      <Text size="sm">{text.hint}</Text>
      <Checkbox.Group value={chosen} onChange={setChosen} mt="md">
        <Stack gap="sm">
          {branches.map((b) => (
            <Checkbox
              key={b.branchId}
              value={String(b.branchId)}
              label={`${b.nameLt} · ${text.copies(b.totalCopies)}`}
            />
          ))}
        </Stack>
      </Checkbox.Group>
      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={onCancel}>
          {text.cancel}
        </Button>
        <Button onClick={handleGenerate} disabled={chosen.length === 0}>
          {text.generate}
        </Button>
      </Group>
    </>
  )
}

export default QrLabelsButton
