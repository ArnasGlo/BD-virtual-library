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
import { roleLabels } from '../../auth/roleLabels.ts'
import { useAuth } from '../../auth/useAuth.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import classes from './AdminPage.module.css'

const text = {
  intro:
    'Naudotojai atsiranda pirmą kartą prisijungę ir gauna skaitytojo rolę. Čia administratorius skiria bibliotekininko ar administratoriaus rolę. Savo rolės pakeisti negalite.',
  search: 'Ieškoti pagal vardą ar el. paštą',
  loadFailed: 'Nepavyko įkelti naudotojų',
  empty: 'Naudotojų nerasta.',
  name: 'Vardas',
  email: 'El. paštas',
  role: 'Rolė',
  roleOf: (name: string) => `${name} rolė`,
  saved: (name: string, role: string) => `${name} dabar: ${role}.`,
  failed: 'Nepavyko',
}

const roles: UserRole[] = ['Reader', 'Librarian', 'Admin']
const pageSize = 20

// Admin only: the admin page shows this tab only to admins, and the API checks the role.
function UsersTab() {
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
      setMessage(text.saved(name, roleLabels[role]))
    } catch (err) {
      setSaveError((err as Error).message)
    } finally {
      setSavingId(null)
    }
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
  } else if (data.items.length === 0) {
    content = <Text c="dimmed">{text.empty}</Text>
  } else {
    content = (
      <>
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="sm" className={classes.table}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{text.name}</Table.Th>
                <Table.Th>{text.email}</Table.Th>
                <Table.Th>{text.role}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((u) => (
                <Table.Tr key={u.id}>
                  <Table.Td>{u.displayName}</Table.Td>
                  <Table.Td>{u.email}</Table.Td>
                  <Table.Td>
                    <Select
                      aria-label={text.roleOf(u.displayName)}
                      maw={220}
                      allowDeselect={false}
                      data={roles.map((r) => ({
                        value: r,
                        label: roleLabels[r],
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
      <Text c="dimmed" mb="lg" className={classes.intro}>
        {text.intro}
      </Text>
      <TextInput
        mb="lg"
        maw={420}
        leftSection={<MdSearch aria-hidden="true" />}
        placeholder={text.search}
        aria-label={text.search}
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
        <Alert color="red" title={text.failed} mb="lg">
          {saveError}
        </Alert>
      )}
      {content}
    </>
  )
}

export default UsersTab
