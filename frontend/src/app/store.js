import { configureStore } from '@reduxjs/toolkit'
import { instructorApi } from '../features/instructor/instructorApi'
import { studentApi } from '../features/student/studentApi'

export const store = configureStore({
  reducer: { [instructorApi.reducerPath]: instructorApi.reducer, [studentApi.reducerPath]: studentApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(instructorApi.middleware, studentApi.middleware),
})
