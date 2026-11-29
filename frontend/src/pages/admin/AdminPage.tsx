import { Tabs, Title } from '@mantine/core'
import { useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth.ts'
import BooksTab from './BooksTab.tsx'
import CategoriesTab from './CategoriesTab.tsx'
import SuggestionsTab from './SuggestionsTab.tsx'
import UsersTab from './UsersTab.tsx'
import WishlistTab from './WishlistTab.tsx'

const text = {
  title: 'Administravimas',
  books: 'Knygos',
  categories: 'Kategorijos',
  users: 'Naudotojai',
  wishlist: 'Pageidaujamos knygos',
  suggestions: 'Pasiūlymai',
}

const tabs = [
  'books',
  'categories',
  'users',
  'wishlist',
  'suggestions',
] as const
type AdminTab = (typeof tabs)[number]

// Staff page with one tab per area, as designed in the aprašas. Books is the first and default one; users (roles)
// is for admins only. The tab is in the URL, so a reload or a shared link opens the same one.
function AdminPage() {
  const { user } = useAuth()
  const isAdmin = user.role === 'Admin'
  const [params, setParams] = useSearchParams()
  const tab: AdminTab =
    tabs.find((t) => t === params.get('tab') && (t !== 'users' || isAdmin)) ??
    'books'

  return (
    <>
      <Title order={1} mb="lg">
        {text.title}
      </Title>
      {/* Not kept mounted: each tab loads fresh, so a suggestion just added shows up in the wishlist. */}
      <Tabs
        value={tab}
        keepMounted={false}
        onChange={(value) =>
          setParams(value && value !== 'books' ? { tab: value } : {}, {
            replace: true,
          })
        }
      >
        <Tabs.List mb="lg">
          <Tabs.Tab value="books">{text.books}</Tabs.Tab>
          <Tabs.Tab value="categories">{text.categories}</Tabs.Tab>
          {isAdmin && <Tabs.Tab value="users">{text.users}</Tabs.Tab>}
          <Tabs.Tab value="wishlist">{text.wishlist}</Tabs.Tab>
          <Tabs.Tab value="suggestions">{text.suggestions}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="books">
          <BooksTab />
        </Tabs.Panel>
        <Tabs.Panel value="categories">
          <CategoriesTab />
        </Tabs.Panel>
        {isAdmin && (
          <Tabs.Panel value="users">
            <UsersTab />
          </Tabs.Panel>
        )}
        <Tabs.Panel value="wishlist">
          <WishlistTab />
        </Tabs.Panel>
        <Tabs.Panel value="suggestions">
          <SuggestionsTab />
        </Tabs.Panel>
      </Tabs>
    </>
  )
}

export default AdminPage
