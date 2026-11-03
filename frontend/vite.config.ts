import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // Entra ID redirects only to registered URIs (http://localhost:5173), so never move to another port.
    port: 5173,
    strictPort: true,
    // Same-origin API calls in dev, so the API needs no CORS setup locally.
    proxy: {
      '/api': {
        target: 'https://localhost:7146',
        // Node doesn't trust the ASP.NET Core dev certificate.
        secure: false,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
