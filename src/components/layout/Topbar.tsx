import { Fragment } from 'react'
import { Bell, ChevronRight, LogOut, Settings, UserRound } from 'lucide-react'
import { useLocation } from 'react-router-dom'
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
  ORDER_INVENTORY_FCST_FORECAST_ROUTE,
  ORDER_INVENTORY_FCST_ROUTE,
  ORDER_INVENTORY_INVENTORY_ROUTE,
  ORDER_INVENTORY_MANAGEMENT_ROUTE,
  PROJECT_LIST_ROUTE,
  PRODUCT_MATRIX_ROUTE,
  PRODUCT_SOLUTIONS_ROUTE,
} from '@/constants/routes'
import type { CurrentUser } from '@/types/app'

interface TopbarProps {
  currentUser: CurrentUser
  onLogout: () => void
  onComingSoon: (label?: string) => void
}

export function Topbar({ currentUser, onLogout, onComingSoon }: TopbarProps) {
  const location = useLocation()
  const avatarText = currentUser.name.slice(0, 1)
  const isProductMatrixDetailPage = location.pathname.startsWith(`${PRODUCT_MATRIX_ROUTE}/detail/`)
  const isProductSolutionsPage = location.pathname.startsWith(PRODUCT_SOLUTIONS_ROUTE)
  const isProductSolutionDetailPage = location.pathname.startsWith(`${PRODUCT_SOLUTIONS_ROUTE}/detail/`)
  const isProductMatrixPage = location.pathname.startsWith('/product-matrix')
  const isMarketingLeadPage = location.pathname.startsWith('/marketing/lead-management')
  const isMarketingCustomerPage = location.pathname.startsWith('/marketing/customer-management')
  const isMarketingLeadDetailPage = location.pathname.startsWith('/marketing/lead-management/detail/')
  const isMarketingCustomerDetailPage = location.pathname.startsWith('/marketing/customer-management/detail/')
  const isMarketingMyLeadPage = location.pathname.startsWith(MARKETING_MY_LEADS_ROUTE)
  const isMarketingPublicLeadPage = location.pathname.startsWith(MARKETING_PUBLIC_LEADS_ROUTE)
  const isMarketingLeadApplicationsPage = location.pathname.startsWith(MARKETING_LEAD_APPLICATIONS_ROUTE)
  const isMarketingCustomerListPage = location.pathname.startsWith(MARKETING_CUSTOMER_LIST_ROUTE)
  const isMarketingMyCustomerPage = location.pathname.startsWith(MARKETING_MY_CUSTOMERS_ROUTE)
  const isMarketingCustomerApplicationsPage = location.pathname.startsWith(MARKETING_CUSTOMER_APPLICATIONS_ROUTE)
  const isOpportunityApplicationsPage = location.pathname.startsWith(OPPORTUNITY_APPLICATIONS_ROUTE)
  const isOpportunityListPage = location.pathname.startsWith(OPPORTUNITY_LIST_ROUTE)
  const isProjectPage = location.pathname.startsWith(PROJECT_LIST_ROUTE)
  const isProjectDetailPage = location.pathname.startsWith(`${PROJECT_LIST_ROUTE}/detail/`)
  const isDetailPage = location.pathname.startsWith(`${OPPORTUNITY_MY_ROUTE}/detail/`)
    || location.pathname.startsWith(`${OPPORTUNITY_CONVERSION_ROUTE}/detail/`)
    || location.pathname.startsWith('/my-leads/detail/')
  const isOrderInventoryPage = location.pathname.startsWith(ORDER_INVENTORY_MANAGEMENT_ROUTE)
  const isInventoryQueryPage = location.pathname.startsWith(ORDER_INVENTORY_INVENTORY_ROUTE)
  const isFcstForecastPage = location.pathname.startsWith(ORDER_INVENTORY_FCST_FORECAST_ROUTE)
  const isFcstDetailPage = location.pathname.startsWith(`${ORDER_INVENTORY_FCST_ROUTE}/detail/`)
  const orderInventoryBreadcrumbItems = isInventoryQueryPage
    ? ['订单库存管理', '库存查询']
    : ['订单库存管理', 'FCST 管理', isFcstForecastPage ? '销售计划预测' : '销售计划', ...(isFcstDetailPage ? ['销售计划详情'] : [])]
  const projectBreadcrumbItems = ['项目管理', '项目列表', ...(isProjectDetailPage ? ['项目详情'] : [])]
  const marketingCustomerBreadcrumbItems = ['营销获客', '客户管理', isMarketingCustomerDetailPage ? '客户详情' : isMarketingCustomerListPage ? '客户列表' : isMarketingMyCustomerPage ? '我的客户' : isMarketingCustomerApplicationsPage ? '客户申请' : '客户管理']
  const marketingLeadBreadcrumbItems = ['营销获客', '线索管理', isMarketingLeadDetailPage ? '线索详情' : isMarketingMyLeadPage ? '我的线索' : isMarketingPublicLeadPage ? '线索公海' : isMarketingLeadApplicationsPage ? '线索申请' : '线索管理']
  const productMatrixBreadcrumbItems = isProductSolutionsPage
    ? ['产品矩阵', '解决方案', ...(isProductSolutionDetailPage ? ['解决方案详情'] : [])]
    : ['产品矩阵', '产品列表', ...(isProductMatrixDetailPage ? ['产品详情'] : [])]
  const opportunityBreadcrumbItems = ['商机管理', isOpportunityApplicationsPage ? '商机申请' : isOpportunityListPage ? '商机列表' : '我的商机', ...(isDetailPage ? ['商机详情'] : [])]

  return (
    <header className="topbar">
      <div className="breadcrumbs">
        {isOrderInventoryPage ? (
          renderBreadcrumbs(orderInventoryBreadcrumbItems)
        ) : isProjectPage ? (
          renderBreadcrumbs(projectBreadcrumbItems)
        ) : isMarketingCustomerPage ? (
          renderBreadcrumbs(marketingCustomerBreadcrumbItems)
        ) : isMarketingLeadPage ? (
          renderBreadcrumbs(marketingLeadBreadcrumbItems)
        ) : isProductMatrixPage ? (
          renderBreadcrumbs(productMatrixBreadcrumbItems)
        ) : (
          renderBreadcrumbs(opportunityBreadcrumbItems)
        )}
      </div>

      <div className="topbar-actions">
        <button type="button" className="icon-btn notification-btn" onClick={() => onComingSoon('通知中心')} aria-label="消息通知">
          <Bell size={16} />
          <span className="notify-dot" />
        </button>

        <div className="user-menu">
          <button type="button" className="avatar-btn" aria-label="个人中心">
            <span className="avatar-inner">{avatarText}</span>
          </button>

          <div className="user-dropdown">
            <div className="user-info">
              <div className="avatar-large">{avatarText}</div>
              <div>
                <div className="user-name">{currentUser.name}</div>
                <div className="user-role">{currentUser.role}</div>
              </div>
            </div>

            <button type="button" className="dropdown-link" onClick={() => onComingSoon('个人资料')}>
              <UserRound size={16} />
              <span>Profile</span>
            </button>
            <button type="button" className="dropdown-link" onClick={() => onComingSoon('设置页')}>
              <Settings size={16} />
              <span>Settings</span>
            </button>
            <button type="button" className="dropdown-link danger" onClick={onLogout}>
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}

function renderBreadcrumbs(items: string[]) {
  return items.map((item, index) => {
    const isLast = index === items.length - 1
    return (
      <Fragment key={`${item}-${index}`}>
        {index > 0 && <ChevronRight size={14} />}
        <span className={`crumb ${isLast ? 'active' : 'disabled'}`}>{item}</span>
      </Fragment>
    )
  })
}
