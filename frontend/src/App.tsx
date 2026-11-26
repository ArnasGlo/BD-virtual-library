import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AuthProvider from './auth/AuthProvider.tsx'
import AppLayout from './layout/AppLayout.tsx'

// Each page is its own chunk, loaded when first opened.
const CatalogPage = lazy(() => import('./pages/catalog/CatalogPage.tsx'))
const BookDetailsPage = lazy(
  () => import('./pages/book-details/BookDetailsPage.tsx'),
)
const ReservationsPage = lazy(
  () => import('./pages/reservations/ReservationsPage.tsx'),
)
const ScanPage = lazy(() => import('./pages/scan/ScanPage.tsx'))

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<CatalogPage />} />
            <Route path="books/:id" element={<BookDetailsPage />} />
            <Route path="reservations" element={<ReservationsPage />} />
            <Route path="scan" element={<ScanPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
