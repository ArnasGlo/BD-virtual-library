import AuthProvider from './auth/AuthProvider.tsx'
import AppLayout from './layout/AppLayout.tsx'
import HomePage from './pages/home/HomePage.tsx'

function App() {
  return (
    <AuthProvider>
      <AppLayout>
        <HomePage />
      </AppLayout>
    </AuthProvider>
  )
}

export default App
