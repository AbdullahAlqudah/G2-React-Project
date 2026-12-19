import { configureStore } from '@reduxjs/toolkit'
import { instructorApi } from '../features/instructor/instructorApi'

export const store = configureStore({
  reducer: { [instructorApi.reducerPath]: instructorApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(instructorApi.middleware),
})
