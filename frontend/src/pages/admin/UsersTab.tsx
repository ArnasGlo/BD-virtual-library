import { useTranslation } from 'react-i18next'
import {
  Alert,
  Center,
  Group,
  Loader,
  Pagination,
  Select,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { MdSearch } from 'react-icons/md'
import { getUsers, updateUserRole } from '../../api/users.ts'
import type { UserRole } from '../../api/users.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import { useAuth } from '../../auth/useAuth.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import InfoHint from '../../components/InfoHint.tsx'
import responsive from '../../components/ResponsiveTable.module.css'
import classes from './AdminPage.module.css'

const roles: UserRole[] = ['Reader', 'Librarian', 'Admin']
const pageSize = 20

// Admin only: the admin page shows this tab only to admins, and the API checks the role.
function UsersTab() {
  const { t } = useTranslation(undefined, { keyPrefix: 'usersTab' })
  const labels = useLabels()
  const { user: me } = useAuth()
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search.trim(), 300)
  const [page, setPage] = useState(1)
  const { data, error, setData } = useApiData(
    (signal) => getUsers(debouncedSearch, page, signal),
    [debouncedSearch, page],
  )
  const [savingId, setSavingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  async function handleRole(id: string, role: UserRole) {
    if (!data) {
      return
    }
    setSavingId(id)
    setMessage(null)
    setSaveError(null)
    try {
      await updateUserRole(id, role)
      setData({
        ...data,
        items: data.items.map((u) => (u.id === id ? { ...u, role } : u)),
      })
      const name = data.items.find((u) => u.id === id)?.displayName ?? ''
      setMessage(t('saved', { name, role: labels.role(role) }))
    } catch (err) {
      setSaveError((err as Error).message)
    } finally {
      setSavingId(null)
    }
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
  } else if (data.items.length === 0) {
    content = <Text c="dimmed">{t('empty')}</Text>
  } else {
    content = (
      <>
        <Table.ScrollContainer minWidth={640} className={responsive.container}>
          <Table
            verticalSpacing="sm"
            className={`${classes.table} ${responsive.table}`}
          >
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('name')}</Table.Th>
                <Table.Th>{t('email')}</Table.Th>
                <Table.Th>{t('role')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((u) => (
                <Table.Tr key={u.id}>
                  <Table.Td>{u.displayName}</Table.Td>
                  <Table.Td data-label={t('email')}>{u.email}</Table.Td>
                  <Table.Td>
                    <Select
                      aria-label={t('roleOf', { name: u.displayName })}
                      maw={220}
                      allowDeselect={false}
                      data={roles.map((r) => ({
                        value: r,
                        label: labels.role(r),
                      }))}
                      value={u.role}
                      disabled={u.id === me.id || savingId !== null}
                      onChange={(value) =>
                        value &&
                        value !== u.role &&
                        handleRole(u.id, value as UserRole)
                      }
                    />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {data.totalCount > pageSize && (
          <Group justify="center" mt="lg">
            <Pagination
              total={Math.ceil(data.totalCount / pageSize)}
              value={page}
              onChange={setPage}
            />
          </Group>
        )}
      </>
    )
  }

  return (
    <>
      <Group mb="sm">
        <InfoHint>{t('intro')}</InfoHint>
      </Group>
      <TextInput
        mb="lg"
        maw={420}
        leftSection={<MdSearch aria-hidden="true" />}
        placeholder={t('search')}
        aria-label={t('search')}
        value={search}
        onChange={(e) => {
          setSearch(e.currentTarget.value)
          setPage(1)
        }}
      />
      {message && (
        <Alert
          color="green"
          mb="lg"
          withCloseButton
          onClose={() => setMessage(null)}
        >
          {message}
        </Alert>
      )}
      {saveError && (
        <Alert color="red" title={t('failed')} mb="lg">
          {saveError}
        </Alert>
      )}
      {content}
    </>
  )
}

export default UsersTab
