import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  createCategory,
  deleteCategory,
  getAdminCategories,
  updateCategory,
} from '../../api/adminCategories.ts'
import type { AdminCategory } from '../../api/adminCategories.ts'
import { ApiError } from '../../api/client.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import CategoriesTab from './CategoriesTab.tsx'

vi.mock('../../api/adminCategories.ts')

const used: AdminCategory = {
  id: 1,
  nameLt: 'Romanai',
  nameEn: 'Novels',
  bookCount: 12,
}
const unused: AdminCategory = {
  id: 2,
  nameLt: 'Poezija',
  nameEn: 'Poetry',
  bookCount: 0,
}

beforeEach(() => {
  vi.mocked(getAdminCategories).mockResolvedValue([used, unused])
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(name: string) {
  return within(screen.getByText(name).closest('tr')!)
}

test('lists categories with their book counts; only an empty one can be deleted', async () => {
  renderWithRouter(<CategoriesTab />)

  await screen.findByText('Romanai')
  expect(row('Romanai').getByText('12')).toBeInTheDocument()
  expect(
    row('Romanai').queryByRole('button', { name: 'Ištrinti' }),
  ).not.toBeInTheDocument()
  expect(
    row('Poezija').getByRole('button', { name: 'Ištrinti' }),
  ).toBeInTheDocument()
})

test('adds a category with both names', async () => {
  vi.mocked(createCategory).mockResolvedValue({
    id: 3,
    nameLt: 'Detektyvai',
    nameEn: 'Crime',
    bookCount: 0,
  })
  renderWithRouter(<CategoriesTab />)
  await screen.findByText('Romanai')

  fireEvent.click(screen.getByRole('button', { name: 'Nauja kategorija' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(
    within(dialog).getByRole('textbox', { name: /lietuviškai/ }),
    { target: { value: ' Detektyvai ' } },
  )
  fireEvent.change(within(dialog).getByRole('textbox', { name: /angliškai/ }), {
    target: { value: 'Crime' },
  })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Nauja kategorija' }),
  )

  await waitFor(() =>
    expect(createCategory).toHaveBeenCalledWith({
      nameLt: 'Detektyvai',
      nameEn: 'Crime',
    }),
  )
  expect(await screen.findByText('Detektyvai')).toBeInTheDocument()
})

test('renames a category and shows a refused name', async () => {
  vi.mocked(updateCategory).mockRejectedValue(
    new ApiError(409, 'Kategorija tokiu pavadinimu jau yra.'),
  )
  renderWithRouter(<CategoriesTab />)
  await screen.findByText('Romanai')

  fireEvent.click(row('Romanai').getByRole('button', { name: 'Redaguoti' }))
  const dialog = await screen.findByRole('dialog')
  expect(
    within(dialog).getByRole('textbox', { name: /lietuviškai/ }),
  ).toHaveValue('Romanai')
  fireEvent.change(
    within(dialog).getByRole('textbox', { name: /lietuviškai/ }),
    { target: { value: 'Poezija' } },
  )
  fireEvent.click(within(dialog).getByRole('button', { name: 'Išsaugoti' }))

  expect(
    await within(dialog).findByText('Kategorija tokiu pavadinimu jau yra.'),
  ).toBeInTheDocument()
  expect(updateCategory).toHaveBeenCalledWith(1, {
    nameLt: 'Poezija',
    nameEn: 'Novels',
  })
})

test('both names are required', async () => {
  renderWithRouter(<CategoriesTab />)
  await screen.findByText('Romanai')

  fireEvent.click(screen.getByRole('button', { name: 'Nauja kategorija' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Nauja kategorija' }),
  )

  expect(
    await within(dialog).findAllByText('Įveskite pavadinimą.'),
  ).toHaveLength(2)
  expect(createCategory).not.toHaveBeenCalled()
})

test('deletes an empty category after confirming', async () => {
  vi.mocked(deleteCategory).mockResolvedValue(null)
  renderWithRouter(<CategoriesTab />)
  await screen.findByText('Poezija')

  fireEvent.click(row('Poezija').getByRole('button', { name: 'Ištrinti' }))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Ištrinti',
    }),
  )

  await waitFor(() => expect(getAdminCategories).toHaveBeenCalledTimes(2))
  expect(deleteCategory).toHaveBeenCalledWith(2)
})
