import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import {
  addCopies,
  deleteCopy,
  getBookCopies,
  markCopyFound,
} from '../../api/adminBooks.ts'
import type { StaffCopy } from '../../api/adminBooks.ts'
import { getBranches } from '../../api/branches.ts'
import type { Branch } from '../../api/branches.ts'
import { formatCopyCode } from '../../components/copyCode.ts'
import { copyStateLabels } from '../../components/statusLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import type { ConfirmAction } from './ConfirmActionModal.tsx'
import classes from './AdminPage.module.css'

const text = {
  title: 'Egzemplioriai',
  add: 'Pridėti egzempliorių',
  addTitle: 'Nauji egzemplioriai',
  branch: 'Padalinys',
  count: 'Kiekis',
  branchRequired: 'Pasirinkite padalinį.',
  cancel: 'Atšaukti',
  close: 'Uždaryti',
  failed: 'Nepavyko',
  loadFailed: 'Nepavyko įkelti egzempliorių',
  empty:
    'Egzempliorių dar nėra. Pridėkite juos, kad knygą būtų galima rezervuoti ir pasiskolinti.',
  code: 'Kodas',
  state: 'Būsena',
  label: 'Lipdukas',
  delete: 'Ištrinti',
  found: 'Rasta',
  added: (n: number) => `Pridėta egzempliorių: ${n}.`,
  printNew: 'Spausdinti jų lipdukus',
  deleteAction: (code: string): Omit<ConfirmAction, 'run'> => ({
    title: 'Ištrinti egzempliorių?',
    body: `Egzempliorius ${code} bus pašalintas. Ištrinti galima tik niekada neskolintą ir nerezervuotą egzempliorių.`,
    confirmLabel: 'Ištrinti',
    color: 'red',
  }),
  foundAction: (code: string): Omit<ConfirmAction, 'run'> => ({
    title: 'Pažymėti rastu?',
    body: `Egzempliorius ${code} grįš į lentyną. Jei šiame padalinyje kas nors laukia eilėje, jis bus rezervuotas pirmajam.`,
    confirmLabel: 'Pažymėti rastu',
  }),
}

// Opens the label page with just these copies.
function labelsLink(bookId: number, copies: StaffCopy[]) {
  return `/books/${bookId}/labels?${copies.map((c) => `copy=${c.id}`).join('&')}`
}

type CopiesSectionProps = {
  bookId: number
  // Copies decide whether the book can be deleted, so the page reloads it after a change.
  onChanged: () => void
}

function CopiesSection({ bookId, onChanged }: CopiesSectionProps) {
  const { data, error, reload } = useApiData(
    (signal) => getBookCopies(bookId, signal),
    [bookId],
  )
  const { data: branches } = useApiData((signal) => getBranches(signal), [])
  const [addOpened, add] = useDisclosure(false)
  const [addKey, setAddKey] = useState(0)
  const [added, setAdded] = useState<StaffCopy[] | null>(null)
  const [confirmOpened, confirm] = useDisclosure(false)
  const [action, setAction] = useState<
    (ConfirmAction & { key: string }) | null
  >(null)

  function refresh() {
    reload()
    onChanged()
  }

  function ask(key: string, confirmAction: ConfirmAction) {
    setAction({ ...confirmAction, key })
    confirm.open()
  }

  let content
  if (error) {
    content = (
      <Alert color="red" title={text.loadFailed}>
        {error.message}
      </Alert>
    )
  } else if (!data) {
    content = (
      <Center py="xl">
        <Loader />
      </Center>
    )
  } else if (data.copies.length === 0) {
    content = <Text c="dimmed">{text.empty}</Text>
  } else {
    content = (
      <Table.ScrollContainer minWidth={640}>
        <Table verticalSpacing="sm" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{text.branch}</Table.Th>
              <Table.Th>{text.code}</Table.Th>
              <Table.Th>{text.state}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.copies.map((copy) => {
              const code = formatCopyCode(copy.code)
              const state = copyStateLabels[copy.state]
              return (
                <Table.Tr key={copy.id}>
                  <Table.Td>{copy.branchNameLt}</Table.Td>
                  <Table.Td className={classes.code}>{code}</Table.Td>
                  <Table.Td>
                    <Badge color={state.color} variant="light">
                      {state.label}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end" wrap="nowrap">
                      {copy.state === 'Lost' ? (
                        <Button
                          size="xs"
                          onClick={() =>
                            ask(`found-${copy.id}`, {
                              ...text.foundAction(code),
                              run: () => markCopyFound(copy.id),
                            })
                          }
                        >
                          {text.found}
                        </Button>
                      ) : (
                        <Button
                          component={Link}
                          to={labelsLink(bookId, [copy])}
                          size="xs"
                          variant="default"
                        >
                          {text.label}
                        </Button>
                      )}
                      {copy.canDelete && (
                        <Button
                          size="xs"
                          variant="default"
                          color="red"
                          onClick={() =>
                            ask(`delete-${copy.id}`, {
                              ...text.deleteAction(code),
                              run: () => deleteCopy(copy.id),
                            })
                          }
                        >
                          {text.delete}
                        </Button>
                      )}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              )
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    )
  }

  return (
    <section>
      <Group justify="space-between" mb="md">
        <Title order={2} size="h3">
          {text.title}
        </Title>
        <Button
          variant="default"
          disabled={!branches}
          onClick={() => {
            setAddKey((k) => k + 1)
            add.open()
          }}
        >
          {text.add}
        </Button>
      </Group>
      {added && (
        <Alert
          color="green"
          mb="md"
          withCloseButton
          onClose={() => setAdded(null)}
        >
          {text.added(added.length)}{' '}
          <Anchor component={Link} to={labelsLink(bookId, added)}>
            {text.printNew}
          </Anchor>
        </Alert>
      )}
      {content}
      {branches && (
        <AddCopiesModal
          key={addKey}
          opened={addOpened}
          branches={branches}
          onAdd={async (branchId, count) => {
            setAdded(await addCopies(bookId, branchId, count))
            add.close()
            refresh()
          }}
          onClose={add.close}
        />
      )}
      <ConfirmActionModal
        key={action?.key}
        opened={confirmOpened}
        action={action}
        onClose={confirm.close}
        onDone={() => {
          confirm.close()
          setAdded(null)
          refresh()
        }}
        onOutdated={refresh}
      />
    </section>
  )
}

type AddCopiesModalProps = {
  opened: boolean
  branches: Branch[]
  // Throws to keep the modal open with the message.
  onAdd: (branchId: number, count: number) => Promise<void>
  onClose: () => void
}

function AddCopiesModal({
  opened,
  branches,
  onAdd,
  onClose,
}: AddCopiesModalProps) {
  const [branchId, setBranchId] = useState<string | null>(null)
  const [count, setCount] = useState<number | string>(1)
  const [branchError, setBranchError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!branchId) {
      setBranchError(text.branchRequired)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onAdd(Number(branchId), Number(count) || 1)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={() => !busy && onClose()}
      title={text.addTitle}
      centered
      closeButtonProps={{ 'aria-label': text.close, disabled: busy }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Select
            label={text.branch}
            required
            searchable
            data={branches.map((b) => ({
              value: String(b.id),
              label: b.nameLt,
            }))}
            value={branchId}
            error={branchError}
            onChange={(value) => {
              setBranchId(value)
              setBranchError(null)
            }}
          />
          {/* At most 20 at once, as AddCopiesRequest allows. */}
          <NumberInput
            label={text.count}
            min={1}
            max={20}
            clampBehavior="strict"
            allowDecimal={false}
            allowNegative={false}
            value={count}
            onChange={setCount}
          />
          {error && (
            <Alert color="red" title={text.failed}>
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose} disabled={busy}>
              {text.cancel}
            </Button>
            <Button type="submit" loading={busy}>
              {text.add}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

export default CopiesSection
