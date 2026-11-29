import {
  Alert,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  createCategory,
  deleteCategory,
  getAdminCategories,
  updateCategory,
} from '../../api/adminCategories.ts'
import type { AdminCategory, CategoryInput } from '../../api/adminCategories.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import ConfirmActionModal from './ConfirmActionModal.tsx'
import type { ConfirmAction } from './ConfirmActionModal.tsx'
import classes from './AdminPage.module.css'

const text = {
  intro:
    'Kategorijos, pagal kurias skaitytojai filtruoja katalogą. Kiekviena knyga priklauso vienai kategorijai. Ištrinti galima tik kategoriją be knygų.',
  add: 'Nauja kategorija',
  addTitle: 'Nauja kategorija',
  editTitle: 'Redaguoti kategoriją',
  save: 'Išsaugoti',
  cancel: 'Atšaukti',
  close: 'Uždaryti',
  failed: 'Nepavyko',
  loadFailed: 'Nepavyko įkelti kategorijų',
  empty: 'Kategorijų dar nėra.',
  nameLt: 'Pavadinimas lietuviškai',
  nameEn: 'Pavadinimas angliškai',
  books: 'Knygų',
  edit: 'Redaguoti',
  delete: 'Ištrinti',
  required: 'Įveskite pavadinimą.',
  deleteAction: (name: string): Omit<ConfirmAction, 'run'> => ({
    title: 'Ištrinti kategoriją?',
    body: `Kategorija „${name}“ bus pašalinta.`,
    confirmLabel: 'Ištrinti',
    color: 'red',
  }),
}

type Editing = { category: AdminCategory | null; key: number }

function CategoriesTab() {
  const { data, error, setData, reload } = useApiData(
    (signal) => getAdminCategories(signal),
    [],
  )
  const [formOpened, form] = useDisclosure(false)
  // Kept after closing, so the modal doesn't change during its fade-out; the key gives each opening a fresh form.
  const [editing, setEditing] = useState<Editing>({ category: null, key: 0 })
  const [confirmOpened, confirm] = useDisclosure(false)
  const [action, setAction] = useState<
    (ConfirmAction & { key: string }) | null
  >(null)

  function openForm(category: AdminCategory | null) {
    setEditing((e) => ({ category, key: e.key + 1 }))
    form.open()
  }

  async function handleSave(input: CategoryInput) {
    const category = editing.category
    if (category) {
      const saved = await updateCategory(category.id, input)
      setData((data ?? []).map((c) => (c.id === saved.id ? saved : c)))
    } else {
      const created = await createCategory(input)
      setData(
        [...(data ?? []), created].sort((a, b) =>
          a.nameLt.localeCompare(b.nameLt, 'lt'),
        ),
      )
    }
    form.close()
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
  } else if (data.length === 0) {
    content = <Text c="dimmed">{text.empty}</Text>
  } else {
    content = (
      <Table.ScrollContainer minWidth={600}>
        <Table verticalSpacing="sm" className={classes.table}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{text.nameLt}</Table.Th>
              <Table.Th>{text.nameEn}</Table.Th>
              <Table.Th>{text.books}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((category) => (
              <Table.Tr key={category.id}>
                <Table.Td>{category.nameLt}</Table.Td>
                <Table.Td>{category.nameEn}</Table.Td>
                <Table.Td>{category.bookCount}</Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => openForm(category)}
                    >
                      {text.edit}
                    </Button>
                    {category.bookCount === 0 && (
                      <Button
                        size="xs"
                        variant="default"
                        color="red"
                        onClick={() => {
                          setAction({
                            ...text.deleteAction(category.nameLt),
                            run: () => deleteCategory(category.id),
                            key: `delete-${category.id}`,
                          })
                          confirm.open()
                        }}
                      >
                        {text.delete}
                      </Button>
                    )}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    )
  }

  return (
    <>
      <Group justify="space-between" align="flex-start" mb="lg">
        <Text c="dimmed" className={classes.intro}>
          {text.intro}
        </Text>
        <Button onClick={() => openForm(null)}>{text.add}</Button>
      </Group>
      {content}
      <CategoryModal
        key={editing.key}
        opened={formOpened}
        category={editing.category}
        onSave={handleSave}
        onClose={form.close}
      />
      <ConfirmActionModal
        key={action?.key}
        opened={confirmOpened}
        action={action}
        onClose={confirm.close}
        onDone={() => {
          confirm.close()
          reload()
        }}
        onOutdated={reload}
      />
    </>
  )
}

type CategoryModalProps = {
  opened: boolean
  category: AdminCategory | null
  // Throws to keep the modal open with the message.
  onSave: (input: CategoryInput) => Promise<void>
  onClose: () => void
}

function CategoryModal({
  opened,
  category,
  onSave,
  onClose,
}: CategoryModalProps) {
  const [nameLt, setNameLt] = useState(category?.nameLt ?? '')
  const [nameEn, setNameEn] = useState(category?.nameEn ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found: Record<string, string> = {}
    if (!nameLt.trim()) {
      found.nameLt = text.required
    }
    if (!nameEn.trim()) {
      found.nameEn = text.required
    }
    setErrors(found)
    if (Object.keys(found).length > 0) {
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSave({ nameLt: nameLt.trim(), nameEn: nameEn.trim() })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={() => !busy && onClose()}
      title={category ? text.editTitle : text.addTitle}
      centered
      closeButtonProps={{ 'aria-label': text.close, disabled: busy }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          {/* Limits match SaveCategoryRequest in the backend. */}
          <TextInput
            label={text.nameLt}
            required
            maxLength={100}
            value={nameLt}
            error={errors.nameLt}
            onChange={(e) => setNameLt(e.currentTarget.value)}
          />
          <TextInput
            label={text.nameEn}
            required
            maxLength={100}
            value={nameEn}
            error={errors.nameEn}
            onChange={(e) => setNameEn(e.currentTarget.value)}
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
              {category ? text.save : text.add}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

export default CategoriesTab
