import { fireEvent, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { BranchCopies } from '../../api/books.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import BranchCopiesList from './BranchCopiesList.tsx'

const branches: BranchCopies[] = [
  {
    branchId: 1,
    nameLt: 'Didlaukio g.',
    nameEn: 'Didlaukio St.',
    address: 'Didlaukio g. 49, Vilnius',
    freeCopies: 2,
    totalCopies: 3,
  },
  {
    branchId: 2,
    nameLt: 'Saltoniškių g.',
    nameEn: 'Saltoniskiu St.',
    address: 'Saltoniškių g. 58, Vilnius',
    freeCopies: 0,
    totalCopies: 1,
  },
]

test('lists your branch first and marks the chosen card', () => {
  renderWithRouter(
    <BranchCopiesList
      branches={branches}
      homeBranchId={2}
      value={1}
      onChange={() => {}}
    />,
  )

  expect(
    screen.getByRole('radiogroup', { name: 'Egzemplioriai' }),
  ).toBeInTheDocument()
  const cards = screen.getAllByRole('radio')
  expect(cards[0]).toHaveTextContent('Jūsų padalinys')
  expect(cards[0]).toHaveTextContent('Saltoniškių g.')
  expect(cards[0]).toHaveTextContent('Visi 1 užimti')
  expect(cards[1]).toHaveTextContent('Laisva 2 iš 3')
  expect(cards[1]).toBeChecked()
  expect(cards[0]).not.toBeChecked()
})

test('reports the clicked branch id as a number', () => {
  const onChange = vi.fn()
  renderWithRouter(
    <BranchCopiesList
      branches={branches}
      homeBranchId={null}
      value={1}
      onChange={onChange}
    />,
  )

  fireEvent.click(screen.getByRole('radio', { name: /Saltoniškių/ }))

  expect(onChange).toHaveBeenCalledWith(2)
})

test('says when the library has no copies', () => {
  renderWithRouter(
    <BranchCopiesList
      branches={[]}
      homeBranchId={null}
      value={null}
      onChange={() => {}}
    />,
  )

  expect(
    screen.getByText('Šios knygos egzempliorių bibliotekoje nėra.'),
  ).toBeInTheDocument()
})
