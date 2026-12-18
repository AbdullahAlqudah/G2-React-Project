import { configureStore } from '@reduxjs/toolkit'
import landing from '../features/marketplace/landingSlice'
import catalog from '../features/marketplace/catalogSlice'
import courseDetails from '../features/marketplace/courseDetailsSlice'

export const store = configureStore({
  reducer: { landing, catalog, courseDetails },
})
