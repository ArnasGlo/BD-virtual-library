import { Center, Loader } from '@mantine/core'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AuthProvider from './auth/AuthProvider.tsx'
import RequireRole from './auth/RequireRole.tsx'
import { staffRoles } from './auth/roles.ts'
import AppLayout from './layout/AppLayout.tsx'

// Each page is its own chunk, loaded when first opened.
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage.tsx'))
const CatalogPage = lazy(() => import('./pages/catalog/CatalogPage.tsx'))
const BookDetailsPage = lazy(
  () => import('./pages/book-details/BookDetailsPage.tsx'),
)
const MyBooksPage = lazy(() => import('./pages/my-books/MyBooksPage.tsx'))
const ScanPage = lazy(() => import('./pages/scan/ScanPage.tsx'))
const ReturnsPage = lazy(() => import('./pages/returns/ReturnsPage.tsx'))
const LabelsPage = lazy(() => import('./pages/labels/LabelsPage.tsx'))
const VotingPage = lazy(() => import('./pages/voting/VotingPage.tsx'))
const AdminPage = lazy(() => import('./pages/admin/AdminPage.tsx'))
const BookFormPage = lazy(() => import('./pages/admin/BookFormPage.tsx'))

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Outside the app shell, so only the label sheets print. */}
          <Route
            path="books/:id/labels"
            element={
              <RequireRole roles={staffRoles}>
                <Suspense
                  fallback={
                    <Center mt="xl">
                      <Loader />
                    </Center>
                  }
                >
                  <LabelsPage />
                </Suspense>
              </RequireRole>
            }
          />
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="catalog" element={<CatalogPage />} />
            <Route path="books/:id" element={<BookDetailsPage />} />
            <Route path="my-books" element={<MyBooksPage />} />
            <Route path="scan" element={<ScanPage />} />
            <Route path="voting" element={<VotingPage />} />
            <Route
              path="returns"
              element={
                <RequireRole roles={staffRoles}>
                  <ReturnsPage />
                </RequireRole>
              }
            />
            <Route
              path="admin"
              element={
                <RequireRole roles={staffRoles}>
                  <AdminPage />
                </RequireRole>
              }
            />
            {/* Keyed apart, so creating a book (new → its id) mounts the edit page fresh with the save message. */}
            <Route
              path="admin/books/new"
              element={
                <RequireRole roles={staffRoles}>
                  <BookFormPage key="new" />
                </RequireRole>
              }
            />
            <Route
              path="admin/books/:id"
              element={
                <RequireRole roles={staffRoles}>
                  <BookFormPage key="edit" />
                </RequireRole>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
