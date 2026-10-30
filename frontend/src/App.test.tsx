import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'
import { theme } from './theme.ts'

test('shows the VIKO logo and the page title', () => {
  render(
    <MantineProvider theme={theme}>
      <App />
    </MantineProvider>,
  )

  expect(
    screen.getByRole('img', { name: 'Vilniaus kolegija' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('heading', { name: 'VIKO biblioteka' }),
  ).toBeInTheDocument()
})
