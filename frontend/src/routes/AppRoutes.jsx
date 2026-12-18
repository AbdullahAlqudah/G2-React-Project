import { Route, Routes } from 'react-router-dom'
import LandingPage from '../features/marketplace/LandingPage'
import CourseListing from '../features/marketplace/CourseListing'
import CourseDetails from '../features/marketplace/CourseDetails'

export default function AppRoutes() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="courses" element={<CourseListing />} />
      <Route path="courses/:courseId" element={<CourseDetails />} />
    </Routes>
  )
}
