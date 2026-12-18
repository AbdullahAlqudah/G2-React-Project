import { configureStore } from '@reduxjs/toolkit'
import landing from '../features/marketplace/landingSlice'

export const store = configureStore({
  reducer: { landing },
})
