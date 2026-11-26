import { MantineProvider } from '@mantine/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { FakeScanner } from '../test/fakeScanner.tsx'
import { theme } from '../theme.ts'
import QrScanner from './QrScanner.tsx'

vi.mock('@yudiel/react-qr-scanner', () => ({ Scanner: FakeScanner }))

function renderScanner() {
  const onCode = vi.fn()
  render(
    <MantineProvider theme={theme}>
      <QrScanner onCode={onCode} busy={false} />
    </MantineProvider>,
  )
  return onCode
}

test('passes a scanned copy code on, normalised', () => {
  const onCode = renderScanner()

  fireEvent.click(screen.getByRole('button', { name: 'Fake scan' }))

  expect(onCode).toHaveBeenCalledWith('K7QX2ABC3DEF4GHJ')
})

test('rejects a QR code that is not a copy code', () => {
  const onCode = renderScanner()

  fireEvent.click(
    screen.getByRole('button', { name: 'Fake scan of another QR' }),
  )

  expect(
    screen.getByText('Tai ne bibliotekos egzemplioriaus QR kodas.'),
  ).toBeInTheDocument()
  expect(onCode).not.toHaveBeenCalled()
})

test('accepts a typed code with dashes and checks its length', () => {
  const onCode = renderScanner()
  const input = screen.getByLabelText('Arba įveskite kodą ranka')

  fireEvent.change(input, { target: { value: 'k7qx-2abc' } })
  fireEvent.click(screen.getByRole('button', { name: 'Tęsti' }))
  expect(
    screen.getByText('Kodą sudaro 16 raidžių ir skaitmenų.'),
  ).toBeInTheDocument()

  fireEvent.change(input, { target: { value: 'k7qx-2abc-3def-4ghj' } })
  fireEvent.click(screen.getByRole('button', { name: 'Tęsti' }))
  expect(onCode).toHaveBeenCalledWith('K7QX2ABC3DEF4GHJ')
})

test('falls back to typing when the camera is denied', () => {
  renderScanner()

  fireEvent.click(screen.getByRole('button', { name: 'Fake camera denied' }))

  expect(screen.getByText(/Kamera nepasiekiama/)).toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Fake scan' }),
  ).not.toBeInTheDocument()
  expect(screen.getByLabelText('Arba įveskite kodą ranka')).toBeInTheDocument()
})
