import { Tabs, Title } from '@mantine/core'
import { useSearchParams } from 'react-router'
import SuggestionsTab from './SuggestionsTab.tsx'
import WishlistTab from './WishlistTab.tsx'

const text = {
  title: 'Administravimas',
  wishlist: 'Pageidaujamos knygos',
  suggestions: 'Pasiūlymai',
}

type AdminTab = 'wishlist' | 'suggestions'

// Staff page with one tab per area, as designed in the aprašas. Milestone 10 adds books, categories and users.
// The tab is in the URL, so a reload or a shared link opens the same one.
function AdminPage() {
  const [params, setParams] = useSearchParams()
  const tab: AdminTab =
    params.get('tab') === 'suggestions' ? 'suggestions' : 'wishlist'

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
          setParams(value === 'suggestions' ? { tab: value } : {}, {
            replace: true,
          })
        }
      >
        <Tabs.List mb="lg">
          <Tabs.Tab value="wishlist">{text.wishlist}</Tabs.Tab>
          <Tabs.Tab value="suggestions">{text.suggestions}</Tabs.Tab>
        </Tabs.List>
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
