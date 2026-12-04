import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import {
  Alert,
  Anchor,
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
import StatusBadge from '../../components/StatusBadge.tsx'
import { copyStateLooks } from '../../components/statusLooks.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import type { ConfirmAction } from './ConfirmActionModal.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './AdminPage.module.css'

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
  const { t } = useTranslation(undefined, { keyPrefix: 'copiesSection' })
  const labels = useLabels()
  const localized = useLocalized()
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
      <Alert color="red" title={t('loadFailed')}>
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
    content = <Text c="dimmed">{t('empty')}</Text>
  } else {
    content = (
      <Table.ScrollContainer minWidth={640} className={responsive.container}>
        <Table
          verticalSpacing="sm"
          className={`${classes.table} ${responsive.table}`}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('branch')}</Table.Th>
              <Table.Th>{t('code')}</Table.Th>
              <Table.Th>{t('state')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.copies.map((copy) => {
              const code = formatCopyCode(copy.code)
              return (
                <Table.Tr key={copy.id}>
                  <Table.Td>
                    {localized(copy.branchNameLt, copy.branchNameEn)}
                  </Table.Td>
                  <Table.Td className={classes.code} data-label={t('code')}>
                    {code}
                  </Table.Td>
                  <Table.Td>
                    <StatusBadge {...copyStateLooks[copy.state]}>
                      {labels.copyState(copy.state)}
                    </StatusBadge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end" wrap="nowrap">
                      {copy.state === 'Lost' ? (
                        <Button
                          size="xs"
                          onClick={() =>
                            ask(`found-${copy.id}`, {
                              title: t('foundAction.title'),
                              body: t('foundAction.body', { code }),
                              confirmLabel: t('foundAction.confirmLabel'),
                              run: () => markCopyFound(copy.id),
                            })
                          }
                        >
                          {t('found')}
                        </Button>
                      ) : (
                        <Button
                          component={Link}
                          to={labelsLink(bookId, [copy])}
                          size="xs"
                          variant="default"
                        >
                          {t('label')}
                        </Button>
                      )}
                      {copy.canDelete && (
                        <Button
                          size="xs"
                          variant="default"
                          color="red"
                          onClick={() =>
                            ask(`delete-${copy.id}`, {
                              title: t('deleteAction.title'),
                              body: t('deleteAction.body', { code }),
                              confirmLabel: t('deleteAction.confirmLabel'),
                              color: 'red',
                              run: () => deleteCopy(copy.id),
                            })
                          }
                        >
                          {t('delete')}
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
          {t('title')}
        </Title>
        <Button
          variant="default"
          disabled={!branches}
          onClick={() => {
            setAddKey((k) => k + 1)
            add.open()
          }}
        >
          {t('add')}
        </Button>
      </Group>
      {added && (
        <Alert
          color="green"
          mb="md"
          withCloseButton
          onClose={() => setAdded(null)}
        >
          {t('added', { n: added.length })}{' '}
          <Anchor component={Link} to={labelsLink(bookId, added)}>
            {t('printNew')}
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
  const { t } = useTranslation(undefined, { keyPrefix: 'copiesSection' })
  const localized = useLocalized()
  const [branchId, setBranchId] = useState<string | null>(null)
  const [count, setCount] = useState<number | string>(1)
  const [branchError, setBranchError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!branchId) {
      setBranchError(t('branchRequired'))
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
      title={t('addTitle')}
      centered
      closeButtonProps={{ 'aria-label': t('close'), disabled: busy }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          <Select
            label={t('branch')}
            required
            searchable
            data={branches.map((b) => ({
              value: String(b.id),
              label: localized(b.nameLt, b.nameEn),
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
            label={t('count')}
            min={1}
            max={20}
            clampBehavior="strict"
            allowDecimal={false}
            allowNegative={false}
            value={count}
            onChange={setCount}
          />
          {error && (
            <Alert color="red" title={t('failed')}>
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose} disabled={busy}>
              {t('cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {t('add')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

export default CopiesSection
