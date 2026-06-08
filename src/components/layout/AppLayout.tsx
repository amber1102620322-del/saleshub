import { useEffect, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  MARKETING_PUBLIC_LEADS_ROUTE,
  OPPORTUNITY_CONVERSION_ROUTE,
  OPPORTUNITY_MY_ROUTE,
  PRODUCT_MATRIX_ROUTE,
} from '@/constants/routes'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { useAppStore } from '@/store/useAppStore'

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000
const LAST_ACTIVE_KEY = 'ai-marketing-last-active'
export function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const logout = useAppStore((state) => state.logout)
  const pushToast = useAppStore((state) => state.pushToast)
  const isProductMatrixPage = location.pathname.startsWith('/product-matrix')
  const isMarketingPage = location.pathname.startsWith('/marketing')
  const isOpportunityPage = location.pathname.startsWith(OPPORTUNITY_MY_ROUTE)
    || location.pathname.startsWith(OPPORTUNITY_CONVERSION_ROUTE)
    || location.pathname.startsWith('/my-leads')

  const handleComingSoon = (label?: string) => {
    pushToast('warning', label ? `${label}开发中，敬请期待。` : '开发中，敬请期待。')
  }

  const handleLogout = () => {
    logout()
    localStorage.removeItem(LAST_ACTIVE_KEY)
    pushToast('success', '已退出登录。')
    navigate('/login', { replace: true })
  }

  useEffect(() => {
    if (!currentUser) {
      return undefined
    }

    const markActive = () => {
      localStorage.setItem(LAST_ACTIVE_KEY, `${Date.now()}`)
    }

    const checkIdleState = () => {
      const lastActive = Number(localStorage.getItem(LAST_ACTIVE_KEY) || Date.now())
      if (Date.now() - lastActive < INACTIVITY_LIMIT_MS) return

      logout()
      localStorage.removeItem(LAST_ACTIVE_KEY)
      pushToast('warning', '会话已超时，请重新登录。')
      navigate('/login', { replace: true })
    }

    markActive()

    const events: Array<keyof WindowEventMap> = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart']
    events.forEach((eventName) => window.addEventListener(eventName, markActive, { passive: true }))
    const timer = window.setInterval(checkIdleState, 30 * 1000)

    return () => {
      events.forEach((eventName) => window.removeEventListener(eventName, markActive))
      window.clearInterval(timer)
    }
  }, [currentUser, logout, navigate, pushToast])

  if (!currentUser) {
    return null
  }

  return (
    <div className="app-shell">
      <Sidebar currentRole={currentUser.role} isDirectorView={isDirectorTestView} />
      <div className="main-shell">
        <nav className="top-nav-bar" aria-label="主导航">
          <div className="top-nav-brand">
            <span className="top-nav-brand-icon">
              <Sparkles size={14} />
            </span>
            <span className="top-nav-brand-text">AI营销管理平台</span>
          </div>
          <div className="top-nav-menu">
            <NavLink
              to={PRODUCT_MATRIX_ROUTE}
              className={({ isActive }) => `top-nav-tab ${isActive || isProductMatrixPage ? 'is-active' : ''}`}
            >
              产品矩阵
            </NavLink>
            <NavLink
              to={MARKETING_PUBLIC_LEADS_ROUTE}
              className={({ isActive }) => `top-nav-tab ${isActive || isMarketingPage ? 'is-active' : ''}`}
            >
              营销获客
            </NavLink>
            <NavLink
              to={OPPORTUNITY_MY_ROUTE}
              className={({ isActive }) => `top-nav-tab ${isActive || isOpportunityPage ? 'is-active' : ''}`}
            >
              商机管理
            </NavLink>
          </div>
        </nav>
        <Topbar currentUser={currentUser} onLogout={handleLogout} onComingSoon={handleComingSoon} />
        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}
