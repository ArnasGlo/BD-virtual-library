import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { getCategories } from '../api/categories.ts'
import { renderWithRouter } from '../test/renderWithRouter.tsx'
import i18n from '../i18n/index.ts'
import CategorySubmenu from './CategorySubmenu.tsx'
import classes from './Sidebar.module.css'

vi.mock('../api/categories.ts')

test('links each category to the filtered catalog and marks the selected one', async () => {
  vi.mocked(getCategories).mockResolvedValue([
    { id: 5, nameLt: 'Istorija', nameEn: 'History' },
    { id: 6, nameLt: 'Mokslas', nameEn: 'Science' },
  ])

  renderWithRouter(<CategorySubmenu />, '/catalog?category=6')

  const history = await screen.findByRole('link', { name: 'Istorija' })
  expect(history).toHaveAttribute('href', '/catalog?category=5')
  expect(screen.getByRole('link', { name: 'Mokslas' })).toHaveClass(
    classes.submenuItemActive,
  )
  expect(screen.getByRole('link', { name: 'Visos knygos' })).not.toHaveClass(
    classes.submenuItemActive,
  )
})

test('category links keep the other catalog filters', async () => {
  vi.mocked(getCategories).mockResolvedValue([
    { id: 5, nameLt: 'Istorija', nameEn: 'History' },
  ])

  renderWithRouter(
    <CategorySubmenu />,
    '/catalog?search=putinas&category=6&page=2',
  )

  expect(await screen.findByRole('link', { name: 'Istorija' })).toHaveAttribute(
    'href',
    '/catalog?search=putinas&category=5',
  )
  expect(screen.getByRole('link', { name: 'Visos knygos' })).toHaveAttribute(
    'href',
    '/catalog?search=putinas',
  )
})

test('in English the categories show English names in English alphabetical order', async () => {
  // Sorted by the Lithuanian name, as the backend sends them.
  vi.mocked(getCategories).mockResolvedValue([
    { id: 1, nameLt: 'Fantastika', nameEn: 'Fantasy & Sci-fi' },
    { id: 2, nameLt: 'Istorija', nameEn: 'History' },
    { id: 3, nameLt: 'Verslas ir ekonomika', nameEn: 'Business & Economics' },
  ])
  await i18n.changeLanguage('en')

  renderWithRouter(<CategorySubmenu />, '/catalog')

  await screen.findByRole('link', { name: 'History' })
  expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual([
    'All books',
    'Business & Economics',
    'Fantasy & Sci-fi',
    'History',
  ])
})
