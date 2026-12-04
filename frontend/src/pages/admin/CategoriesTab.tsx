import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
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
import InfoHint from '../../components/InfoHint.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './AdminPage.module.css'

type Editing = { category: AdminCategory | null; key: number }

function CategoriesTab() {
  const { t } = useTranslation(undefined, { keyPrefix: 'categoriesTab' })
  const localized = useLocalized()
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
  } else if (data.length === 0) {
    content = <Text c="dimmed">{t('empty')}</Text>
  } else {
    content = (
      <Table.ScrollContainer minWidth={600} className={responsive.container}>
        <Table
          verticalSpacing="sm"
          className={`${classes.table} ${responsive.table}`}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('nameLt')}</Table.Th>
              <Table.Th>{t('nameEn')}</Table.Th>
              <Table.Th>{t('books')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((category) => (
              <Table.Tr key={category.id}>
                <Table.Td>{category.nameLt}</Table.Td>
                <Table.Td data-label={t('nameEn')}>{category.nameEn}</Table.Td>
                <Table.Td data-label={t('books')}>
                  {category.bookCount}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    <Button
                      size="xs"
                      variant="default"
                      onClick={() => openForm(category)}
                    >
                      {t('edit')}
                    </Button>
                    {category.bookCount === 0 && (
                      <Button
                        size="xs"
                        variant="default"
                        color="red"
                        onClick={() => {
                          setAction({
                            title: t('deleteAction.title'),
                            body: t('deleteAction.body', {
                              name: localized(category.nameLt, category.nameEn),
                            }),
                            confirmLabel: t('deleteAction.confirmLabel'),
                            color: 'red',
                            run: () => deleteCategory(category.id),
                            key: `delete-${category.id}`,
                          })
                          confirm.open()
                        }}
                      >
                        {t('delete')}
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
      <Group justify="space-between" align="center" mb="lg">
        <InfoHint>{t('intro')}</InfoHint>
        <Button onClick={() => openForm(null)}>{t('add')}</Button>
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
  const { t } = useTranslation(undefined, { keyPrefix: 'categoriesTab' })
  const [nameLt, setNameLt] = useState(category?.nameLt ?? '')
  const [nameEn, setNameEn] = useState(category?.nameEn ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const found: Record<string, string> = {}
    if (!nameLt.trim()) {
      found.nameLt = t('required')
    }
    if (!nameEn.trim()) {
      found.nameEn = t('required')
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
      title={category ? t('editTitle') : t('addTitle')}
      centered
      closeButtonProps={{ 'aria-label': t('close'), disabled: busy }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack>
          {/* Limits match SaveCategoryRequest in the backend. */}
          <TextInput
            label={t('nameLt')}
            required
            maxLength={100}
            value={nameLt}
            error={errors.nameLt}
            onChange={(e) => setNameLt(e.currentTarget.value)}
          />
          <TextInput
            label={t('nameEn')}
            required
            maxLength={100}
            value={nameEn}
            error={errors.nameEn}
            onChange={(e) => setNameEn(e.currentTarget.value)}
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
              {category ? t('save') : t('add')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

export default CategoriesTab
