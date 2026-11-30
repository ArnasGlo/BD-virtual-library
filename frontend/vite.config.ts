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
  build: {
    rolldownOptions: {
      output: {
        // Libraries change less often than app code, so their chunks stay cached across deploys.
        codeSplitting: {
          groups: [
            // Only the dashboard draws charts, so recharts stays out of the shared Mantine chunk. Its helper
            // libraries get a chunk of their own, which keeps both under the 500 kB warning.
            {
              name: 'charts',
              test: /node_modules[\\/](@mantine[\\/]charts|recharts)[\\/]/,
              priority: 1,
            },
            {
              name: 'charts-vendor',
              test: /node_modules[\\/](d3-[^\\/]+|victory-vendor|@reduxjs|redux|reselect|immer|es-toolkit|decimal\.js-light)[\\/]/,
              priority: 2,
            },
            { name: 'msal', test: /node_modules[\\/]@azure/ },
            { name: 'mantine', test: /node_modules[\\/]@mantine/ },
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Tests use the dev sign-in even when .env.local switches `npm run dev` to Entra.
    env: { VITE_AUTH_MODE: 'dev' },
  },
})
