import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { initializeAuth } from '../authSlice'

export default function AuthInitializer({ children }) {
  const dispatch = useDispatch()

  useEffect(() => {
    dispatch(initializeAuth())
  }, [dispatch])

  return children
}