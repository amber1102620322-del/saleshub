import { Navigate } from 'react-router-dom'
import { OPPORTUNITY_MY_ROUTE } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'

export default function RootRedirect() {
  const isLoggedIn = useAppStore((state) => state.isLoggedIn)
  return <Navigate to={isLoggedIn ? OPPORTUNITY_MY_ROUTE : '/login'} replace />
}
