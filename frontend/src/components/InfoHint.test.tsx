import { MantineProvider } from '@mantine/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { theme } from '../theme.ts'
import InfoHint from './InfoHint.tsx'

test('keeps the explanation out of the way until the (i) is clicked', async () => {
  render(
    <MantineProvider theme={theme}>
      <InfoHint>
        Neatitikimai – grąžinimai, nepatvirtinti per 5 dienas.
      </InfoHint>
    </MantineProvider>,
  )

  expect(screen.queryByText(/Neatitikimai/)).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Kaip tai veikia?' }))

  expect(await screen.findByText(/Neatitikimai/)).toBeInTheDocument()
})
