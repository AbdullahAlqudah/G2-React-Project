import { Route, Routes } from 'react-router-dom'
import AppShell from '../layouts/AppShell'
import CareerPathsPage from '../features/career/pages/CareerPathsPage'
import CareerPathDetailsPage from '../features/career/pages/CareerPathDetailsPage'

function Home() {
  return (
    <section>
      <h1>CareerPath AI</h1>
      <p>Shared application foundation.</p>
    </section>
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />

        <Route
          path="career-paths"
          element={<CareerPathsPage />}
        />
        <Route
  path="career-paths/:id"
  element={<CareerPathDetailsPage />}
/>
      </Route>
    </Routes>
  )
}