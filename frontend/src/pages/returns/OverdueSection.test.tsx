import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/client.ts'
import { getOverdueLoans, markLost } from '../../api/loans.ts'
import type { OverdueLoan } from '../../api/loans.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import OverdueSection from './OverdueSection.tsx'

vi.mock('../../api/loans.ts')

const overdue: OverdueLoan = {
  loanId: 5,
  code: 'ABCD2345EFGH6789',
  bookId: 10,
  title: 'Dune',
  readerName: 'Mantas Jonaitis',
  branchNameLt: 'Ekonomikos fakulteto biblioteka',
  branchNameEn: 'Ekonomikos fakulteto biblioteka',
  dueAt: '2026-10-20T08:00:00Z',
}

beforeEach(() => {
  vi.mocked(getOverdueLoans).mockResolvedValue([overdue])
})

afterEach(() => {
  vi.resetAllMocks()
})

test('lists overdue loans with the reader and the code', async () => {
  renderWithRouter(<OverdueSection />)

  const row = (await screen.findByText('Dune')).closest('tr')!
  expect(row).toHaveTextContent('Mantas Jonaitis')
  expect(row).toHaveTextContent('ABCD-2345-EFGH-6789')
})

test('marks an overdue loan lost after confirming and removes its row', async () => {
  vi.mocked(markLost).mockResolvedValue(null)
  renderWithRouter(<OverdueSection />)
  await screen.findByText('Dune')

  fireEvent.click(screen.getByRole('button', { name: 'Pažymėti prarasta' }))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Pažymėti prarastu',
    }),
  )

  await waitFor(() => expect(screen.queryByText('Dune')).toBeNull())
  expect(markLost).toHaveBeenCalledWith(5)
})

test('reloads the list when the reader returned it meanwhile', async () => {
  vi.mocked(markLost).mockRejectedValue(
    new ApiError(409, 'Ši paskola jau grąžinta.'),
  )
  renderWithRouter(<OverdueSection />)
  await screen.findByText('Dune')

  fireEvent.click(screen.getByRole('button', { name: 'Pažymėti prarasta' }))
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Pažymėti prarastu',
    }),
  )

  expect(
    await screen.findByText('Ši paskola jau grąžinta.'),
  ).toBeInTheDocument()
  await waitFor(() => expect(getOverdueLoans).toHaveBeenCalledTimes(2))
})

test('says when nothing is overdue', async () => {
  vi.mocked(getOverdueLoans).mockResolvedValue([])
  renderWithRouter(<OverdueSection />)

  expect(
    await screen.findByText('Vėluojančių paskolų nėra.'),
  ).toBeInTheDocument()
})
