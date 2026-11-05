import { MantineProvider } from '@mantine/core'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { theme } from '../theme.ts'
import LocationProbe from './LocationProbe.tsx'

export function renderWithRouter(ui: ReactNode, url = '/') {
  return render(
    <MantineProvider theme={theme}>
      <MemoryRouter initialEntries={[url]}>
        {ui}
        <LocationProbe />
      </MemoryRouter>
    </MantineProvider>,
  )
}
