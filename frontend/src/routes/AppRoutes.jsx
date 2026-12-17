import { Route, Routes } from 'react-router-dom'
import AppShell from '../layouts/AppShell'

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
      </Route>
    </Routes>
  )
}
