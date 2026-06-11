import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { ToastViewport } from '@/components/common/ToastViewport'
import { AppLayout } from '@/components/layout/AppLayout'
import {
  MARKETING_CUSTOMER_APPLICATIONS_ROUTE,
  MARKETING_CUSTOMER_LIST_ROUTE,
  MARKETING_LEAD_APPLICATIONS_ROUTE,
  MARKETING_MY_CUSTOMERS_ROUTE,
  MARKETING_MY_LEADS_ROUTE,
  MARKETING_PUBLIC_LEADS_ROUTE,
  OPPORTUNITY_APPLICATIONS_ROUTE,
  OPPORTUNITY_CONVERSION_ROUTE,
  OPPORTUNITY_LIST_ROUTE,
  OPPORTUNITY_MY_ROUTE,
  OPPORTUNITY_PUBLIC_ROUTE,
  ORDER_INVENTORY_FCST_FORECAST_ROUTE,
  ORDER_INVENTORY_FCST_ROUTE,
  ORDER_INVENTORY_INVENTORY_ROUTE,
  ORDER_INVENTORY_MANAGEMENT_ROUTE,
  PROJECT_LIST_ROUTE,
  PRODUCT_MATRIX_ROUTE,
  PRODUCT_SOLUTIONS_ROUTE,
  getFcstDetailRoute,
  getOpportunityDetailRoute,
  getProjectDetailRoute,
  getSolutionDetailRoute,
} from '@/constants/routes'
import CustomerDetailPage from './pages/CustomerDetailPage'
import CustomerListPage from './pages/CustomerListPage'
import LoginPage from './pages/LoginPage'
import LeadApplicationsPage from './pages/LeadApplicationsPage'
import MarketingPublicLeadsPage from './pages/MarketingPublicLeadsPage'
import MyLeadDetailPage from './pages/MyLeadDetailPage'
import MyLeadsPage from './pages/MyLeadsPage'
import ProductDetailPage from './pages/ProductDetailPage'
import OrderInventoryManagementPage from './pages/OrderInventoryManagementPage'
import ProductMatrixPage from './pages/ProductMatrixPage'
import ProductSolutionDetailPage from './pages/ProductSolutionDetailPage'
import ProductSolutionsPage from './pages/ProductSolutionsPage'
import RootRedirect from './pages/RootRedirect'
import CustomerApplicationsPage from '@/pages/CustomerApplicationsPage'
import FcstDetailPage from '@/pages/FcstDetailPage'
import MyCustomersPage from '@/pages/MyCustomersPage'
import OpportunityApplicationsPage from './pages/OpportunityApplicationsPage'
import MyOpportunitiesPage from '@/pages/MyOpportunitiesPage'
import OpportunityDetailPage from '@/pages/OpportunityDetailPage'
import OpportunityListPage from '@/pages/OpportunityListPage'
import ProjectDetailPage from '@/pages/ProjectDetailPage'
import ProjectListPage from '@/pages/ProjectListPage'
import { useAppStore } from '@/store/useAppStore'

function ProtectedRoute({ children }: { children: ReactNode }) {
  const isLoggedIn = useAppStore((state) => state.isLoggedIn)
  if (!isLoggedIn) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

function LegacyLeadDetailRedirect() {
  const { leadId } = useParams()

  if (!leadId) {
    return <Navigate to={OPPORTUNITY_CONVERSION_ROUTE} replace />
  }

  return <Navigate to={getOpportunityDetailRoute(leadId)} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path={PRODUCT_MATRIX_ROUTE} element={<ProtectedRoute><AppLayout><ProductMatrixPage /></AppLayout></ProtectedRoute>} />
        <Route path={PRODUCT_SOLUTIONS_ROUTE} element={<ProtectedRoute><AppLayout><ProductSolutionsPage /></AppLayout></ProtectedRoute>} />
        <Route path={getSolutionDetailRoute(':solutionId')} element={<ProtectedRoute><AppLayout><ProductSolutionDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={`${PRODUCT_MATRIX_ROUTE}/detail/:productId`} element={<ProtectedRoute><AppLayout><ProductDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={MARKETING_PUBLIC_LEADS_ROUTE} element={<ProtectedRoute><AppLayout><MarketingPublicLeadsPage /></AppLayout></ProtectedRoute>} />
        <Route path={MARKETING_MY_LEADS_ROUTE} element={<ProtectedRoute><AppLayout><MyLeadsPage /></AppLayout></ProtectedRoute>} />
        <Route path={MARKETING_LEAD_APPLICATIONS_ROUTE} element={<ProtectedRoute><AppLayout><LeadApplicationsPage /></AppLayout></ProtectedRoute>} />
        <Route path="/marketing/lead-management/detail/:leadId" element={<ProtectedRoute><AppLayout><MyLeadDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={MARKETING_CUSTOMER_LIST_ROUTE} element={<ProtectedRoute><AppLayout><CustomerListPage /></AppLayout></ProtectedRoute>} />
        <Route path={MARKETING_MY_CUSTOMERS_ROUTE} element={<ProtectedRoute><AppLayout><MyCustomersPage /></AppLayout></ProtectedRoute>} />
        <Route path={MARKETING_CUSTOMER_APPLICATIONS_ROUTE} element={<ProtectedRoute><AppLayout><CustomerApplicationsPage /></AppLayout></ProtectedRoute>} />
        <Route path="/marketing/customer-management/detail/:customerId" element={<ProtectedRoute><AppLayout><CustomerDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={OPPORTUNITY_PUBLIC_ROUTE} element={<Navigate to={OPPORTUNITY_MY_ROUTE} replace />} />
        <Route path={OPPORTUNITY_LIST_ROUTE} element={<ProtectedRoute><AppLayout><OpportunityListPage /></AppLayout></ProtectedRoute>} />
        <Route path={OPPORTUNITY_MY_ROUTE} element={<ProtectedRoute><AppLayout><MyOpportunitiesPage /></AppLayout></ProtectedRoute>} />
        <Route path={OPPORTUNITY_APPLICATIONS_ROUTE} element={<ProtectedRoute><AppLayout><OpportunityApplicationsPage /></AppLayout></ProtectedRoute>} />
        <Route path={`${OPPORTUNITY_MY_ROUTE}/detail/:opportunityId`} element={<ProtectedRoute><AppLayout><OpportunityDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={PROJECT_LIST_ROUTE} element={<ProtectedRoute><AppLayout><ProjectListPage /></AppLayout></ProtectedRoute>} />
        <Route path={getProjectDetailRoute(':projectId')} element={<ProtectedRoute><AppLayout><ProjectDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={OPPORTUNITY_CONVERSION_ROUTE} element={<Navigate to={OPPORTUNITY_MY_ROUTE} replace />} />
        <Route path={`${OPPORTUNITY_CONVERSION_ROUTE}/detail/:leadId`} element={<LegacyLeadDetailRedirect />} />
        <Route path={ORDER_INVENTORY_MANAGEMENT_ROUTE} element={<Navigate to={ORDER_INVENTORY_FCST_ROUTE} replace />} />
        <Route path={ORDER_INVENTORY_FCST_ROUTE} element={<ProtectedRoute><AppLayout><OrderInventoryManagementPage mode="fcst" /></AppLayout></ProtectedRoute>} />
        <Route path={ORDER_INVENTORY_FCST_FORECAST_ROUTE} element={<ProtectedRoute><AppLayout><OrderInventoryManagementPage mode="forecast" /></AppLayout></ProtectedRoute>} />
        <Route path={getFcstDetailRoute(':planId')} element={<ProtectedRoute><AppLayout><FcstDetailPage /></AppLayout></ProtectedRoute>} />
        <Route path={ORDER_INVENTORY_INVENTORY_ROUTE} element={<ProtectedRoute><AppLayout><OrderInventoryManagementPage mode="inventory" /></AppLayout></ProtectedRoute>} />
        <Route path="/my-leads" element={<Navigate to={OPPORTUNITY_MY_ROUTE} replace />} />
        <Route path="/my-leads/detail/:leadId" element={<LegacyLeadDetailRedirect />} />
      </Routes>
      <ToastViewport />
    </BrowserRouter>
  )
}
