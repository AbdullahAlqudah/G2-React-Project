import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import authReducer, { clearSession, login, logout } from '../features/auth/authSlice'
import { dev1Api } from '../features/dev1/dataApi'

// Discard cached admin/profile responses when the authenticated identity changes.
const sessionListener = createListenerMiddleware()
sessionListener.startListening({
  matcher: isAnyOf(clearSession, login.fulfilled, logout.fulfilled),
  effect: (_, listener) => listener.dispatch(dev1Api.util.resetApiState()),
})

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [dev1Api.reducerPath]: dev1Api.reducer,
  },
  middleware: getDefaultMiddleware => getDefaultMiddleware().prepend(sessionListener.middleware).concat(dev1Api.middleware),
})
