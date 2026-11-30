import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { getBranches } from '../api/branches.ts'
import { renderWithRouter } from '../test/renderWithRouter.tsx'
import Topbar from './Topbar.tsx'

vi.mock('../api/branches.ts')

afterEach(() => localStorage.clear())

function renderTopbar(url: string) {
  vi.mocked(getBranches).mockResolvedValue([
    {
      id: 4,
      nameLt: 'Statybos fakulteto biblioteka',
      nameEn: 'Faculty of Civil Engineering Library',
      address: 'Antakalnio g. 54, Vilnius',
    },
  ])
  renderWithRouter(<Topbar menuOpened={false} />, url)
}

test('search keeps the catalog filters and goes back to the first page', () => {
  renderTopbar('/catalog?category=5&page=3')

  const box = screen.getByRole('searchbox')
  fireEvent.change(box, { target: { value: '  putinas ' } })
  fireEvent.submit(screen.getByRole('search'))

  expect(screen.getByTestId('location')).toHaveTextContent(
    '/catalog?category=5&search=putinas',
  )
})

test('search from a book page starts a fresh catalog search', () => {
  renderTopbar('/books/7')

  const box = screen.getByRole('searchbox')
  fireEvent.change(box, { target: { value: 'putinas' } })
  fireEvent.submit(screen.getByRole('search'))

  expect(screen.getByTestId('location')).toHaveTextContent(
    '/catalog?search=putinas',
  )
})

test('a remembered branch that no longer exists is forgotten', async () => {
  localStorage.setItem('viko-library.branch', '99')

  renderTopbar('/')

  await waitFor(() =>
    expect(localStorage.getItem('viko-library.branch')).toBe('null'),
  )
})

test('the chosen branch is remembered', async () => {
  renderTopbar('/?page=2')

  fireEvent.click(screen.getByLabelText('Padalinys', { selector: 'input' }))
  fireEvent.click(
    // hidden: the dropdown is still in its opening transition.
    await screen.findByRole('option', {
      name: 'Statybos fakulteto biblioteka',
      hidden: true,
    }),
  )

  await waitFor(() =>
    expect(localStorage.getItem('viko-library.branch')).toBe('4'),
  )
  expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
})
