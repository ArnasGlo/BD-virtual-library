import { Link, useSearchParams } from 'react-router'
import { getCategories } from '../api/categories.ts'
import { useApiData } from '../hooks/useApiData.ts'
import classes from './Sidebar.module.css'

const text = {
  all: 'Visos knygos',
  loadFailed: 'Nepavyko įkelti kategorijų',
}

function itemClass(active: boolean) {
  return active
    ? `${classes.submenuItem} ${classes.submenuItemActive}`
    : classes.submenuItem
}

type CategorySubmenuProps = {
  onNavigate?: () => void
}

// The selected category lives in the URL (?category=<id>), so the catalog reads the same value.
function CategorySubmenu({ onNavigate }: CategorySubmenuProps) {
  const [searchParams] = useSearchParams()
  const selected = searchParams.get('category')
  const { data: categories, error } = useApiData(getCategories, [])

  return (
    <div className={classes.submenu}>
      <Link
        to="/"
        onClick={onNavigate}
        className={itemClass(selected === null)}
      >
        {text.all}
      </Link>
      {/* Already sorted by the backend. */}
      {categories?.map((category) => (
        <Link
          key={category.id}
          to={`/?category=${category.id}`}
          onClick={onNavigate}
          className={itemClass(selected === String(category.id))}
        >
          {category.nameLt}
        </Link>
      ))}
      {error && <p className={classes.submenuError}>{text.loadFailed}</p>}
    </div>
  )
}

export default CategorySubmenu
