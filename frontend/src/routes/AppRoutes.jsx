import { Route, Routes } from 'react-router-dom'
import LandingPage from '../features/marketplace/LandingPage'
import CourseListing from '../features/marketplace/CourseListing'
import CourseDetails from '../features/marketplace/CourseDetails'
import InstructorProfile from '../features/marketplace/InstructorProfile'
import Wishlist from '../features/marketplace/Wishlist'
import Cart from '../features/cart/Cart'
import CheckoutResult from '../features/payment/CheckoutResult'

export default function AppRoutes() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="courses" element={<CourseListing />} />
      <Route path="courses/:courseId" element={<CourseDetails />} />
      <Route path="instructors/:instructorId" element={<InstructorProfile />} />
      <Route path="wishlist" element={<Wishlist />} />
      <Route path="cart" element={<Cart />} />
      <Route path="checkout/success" element={<CheckoutResult />} />
      <Route path="checkout/cancel" element={<CheckoutResult cancelled />} />
    </Routes>
  )
}
