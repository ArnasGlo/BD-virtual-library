import { MantineProvider } from '@mantine/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n/index.ts'
import App from './App.tsx'
import { theme } from './theme.ts'
import '@mantine/core/styles.css'
import '@mantine/charts/styles.css'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Mantine follows the OS dark mode by default; the VIKO theme is light-only. */}
    <MantineProvider theme={theme} forceColorScheme="light">
      <App />
    </MantineProvider>
  </StrictMode>,
)
