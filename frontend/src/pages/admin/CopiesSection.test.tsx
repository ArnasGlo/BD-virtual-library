import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  addCopies,
  deleteCopy,
  getBookCopies,
  markCopyFound,
} from '../../api/adminBooks.ts'
import type { BookCopies } from '../../api/adminBooks.ts'
import { getBranches } from '../../api/branches.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import CopiesSection from './CopiesSection.tsx'

vi.mock('../../api/adminBooks.ts')
vi.mock('../../api/branches.ts')

const copies: BookCopies = {
  bookId: 7,
  title: 'Altorių šešėly',
  copies: [
    {
      id: 1,
      code: 'K7QX2ABC3DEF4GHJ',
      branchId: 1,
      branchNameLt: 'Didlaukio g.',
      branchNameEn: 'Didlaukio g.',
      state: 'Available',
      canDelete: true,
    },
    {
      id: 2,
      code: 'ABCD2345EFGH6789',
      branchId: 1,
      branchNameLt: 'Didlaukio g.',
      branchNameEn: 'Didlaukio g.',
      state: 'Borrowed',
      canDelete: false,
    },
    {
      id: 3,
      code: 'LOST2345EFGH6789',
      branchId: 2,
      branchNameLt: 'Saltoniškių g.',
      branchNameEn: 'Saltoniškių g.',
      state: 'Lost',
      canDelete: false,
    },
  ],
}

const onChanged = vi.fn()

beforeEach(() => {
  vi.mocked(getBookCopies).mockResolvedValue(copies)
  vi.mocked(getBranches).mockResolvedValue([
    {
      id: 1,
      nameLt: 'Didlaukio g.',
      nameEn: 'Didlaukio St.',
      address: 'Didlaukio g. 45',
    },
    {
      id: 2,
      nameLt: 'Saltoniškių g.',
      nameEn: 'Saltoniskiu St.',
      address: 'Saltoniškių g. 58',
    },
  ])
})

afterEach(() => {
  vi.resetAllMocks()
})

function row(code: string) {
  return screen.getByText(code).closest('tr')!
}

test('shows each copy with the actions its state allows', async () => {
  renderWithRouter(<CopiesSection bookId={7} onChanged={onChanged} />)

  await screen.findByText('K7QX-2ABC-3DEF-4GHJ')
  const free = within(row('K7QX-2ABC-3DEF-4GHJ'))
  expect(free.getByText('Laisva')).toBeInTheDocument()
  expect(free.getByRole('link', { name: 'Lipdukas' })).toHaveAttribute(
    'href',
    '/books/7/labels?copy=1',
  )
  expect(free.getByRole('button', { name: 'Ištrinti' })).toBeInTheDocument()
  // Borrowed before: it has history, so it can't be deleted.
  expect(
    within(row('ABCD-2345-EFGH-6789')).queryByRole('button', {
      name: 'Ištrinti',
    }),
  ).not.toBeInTheDocument()
  // A Lost copy is on no shelf: no label, but it can be marked found.
  const lost = within(row('LOST-2345-EFGH-6789'))
  expect(lost.getByText('Prarasta')).toBeInTheDocument()
  expect(lost.queryByRole('link', { name: 'Lipdukas' })).not.toBeInTheDocument()
  expect(lost.getByRole('button', { name: 'Rasta' })).toBeInTheDocument()
})

test('adds copies at a branch and offers labels for just those', async () => {
  vi.mocked(addCopies).mockResolvedValue([
    {
      id: 8,
      code: 'NEW12345EFGH6789',
      branchId: 2,
      branchNameLt: 'Saltoniškių g.',
      branchNameEn: 'Saltoniškių g.',
      state: 'Available',
      canDelete: true,
    },
    {
      id: 9,
      code: 'NEW22345EFGH6789',
      branchId: 2,
      branchNameLt: 'Saltoniškių g.',
      branchNameEn: 'Saltoniškių g.',
      state: 'Available',
      canDelete: true,
    },
  ])
  renderWithRouter(<CopiesSection bookId={7} onChanged={onChanged} />)
  await screen.findByText('K7QX-2ABC-3DEF-4GHJ')

  fireEvent.click(screen.getByRole('button', { name: 'Pridėti egzempliorių' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('combobox', { name: /^Padalinys/ }))
  fireEvent.click(
    await screen.findByRole('option', { name: 'Saltoniškių g.', hidden: true }),
  )
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Kiekis' }), {
    target: { value: '2' },
  })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Pridėti egzempliorių' }),
  )

  await waitFor(() => expect(addCopies).toHaveBeenCalledWith(7, 2, 2))
  expect(await screen.findByText(/Pridėta egzempliorių: 2/)).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Spausdinti jų lipdukus' }),
  ).toHaveAttribute('href', '/books/7/labels?copy=8&copy=9')
  expect(onChanged).toHaveBeenCalled()
})

test('asks for a branch before adding', async () => {
  renderWithRouter(<CopiesSection bookId={7} onChanged={onChanged} />)
  await screen.findByText('K7QX-2ABC-3DEF-4GHJ')

  fireEvent.click(screen.getByRole('button', { name: 'Pridėti egzempliorių' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Pridėti egzempliorių' }),
  )

  expect(
    await within(dialog).findByText('Pasirinkite padalinį.'),
  ).toBeInTheDocument()
  expect(addCopies).not.toHaveBeenCalled()
})

test('marks a Lost copy found after confirming', async () => {
  vi.mocked(markCopyFound).mockResolvedValue(null)
  renderWithRouter(<CopiesSection bookId={7} onChanged={onChanged} />)
  await screen.findByText('LOST-2345-EFGH-6789')

  fireEvent.click(
    within(row('LOST-2345-EFGH-6789')).getByRole('button', { name: 'Rasta' }),
  )
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Pažymėti rastu',
    }),
  )

  // The list is loaded again, as the copy may now be reserved for someone in the queue.
  await waitFor(() => expect(getBookCopies).toHaveBeenCalledTimes(2))
  expect(markCopyFound).toHaveBeenCalledWith(3)
})

test('deletes an unused copy after confirming', async () => {
  vi.mocked(deleteCopy).mockResolvedValue(null)
  renderWithRouter(<CopiesSection bookId={7} onChanged={onChanged} />)
  await screen.findByText('K7QX-2ABC-3DEF-4GHJ')

  fireEvent.click(
    within(row('K7QX-2ABC-3DEF-4GHJ')).getByRole('button', {
      name: 'Ištrinti',
    }),
  )
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Ištrinti',
    }),
  )

  await waitFor(() => expect(getBookCopies).toHaveBeenCalledTimes(2))
  expect(deleteCopy).toHaveBeenCalledWith(1)
  expect(onChanged).toHaveBeenCalled()
})

test('a book without copies says what to do', async () => {
  vi.mocked(getBookCopies).mockResolvedValue({ ...copies, copies: [] })
  renderWithRouter(<CopiesSection bookId={7} onChanged={onChanged} />)

  expect(await screen.findByText(/Egzempliorių dar nėra/)).toBeInTheDocument()
})
