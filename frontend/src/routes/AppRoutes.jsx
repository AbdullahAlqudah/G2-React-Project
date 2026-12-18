import { Route, Routes } from 'react-router-dom'
import LandingPage from '../features/marketplace/LandingPage'

export default function AppRoutes() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
    </Routes>
  )
}
