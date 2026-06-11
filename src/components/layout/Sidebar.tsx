import { useState } from 'react'
import { BriefcaseBusiness, ChevronDown, FolderKanban, Package, ScrollText, Users } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import {
  MARKETING_CUSTOMER_LIST_ROUTE,
  MARKETING_MY_CUSTOMERS_ROUTE,
  MARKETING_MY_LEADS_ROUTE,
  MARKETING_PUBLIC_LEADS_ROUTE,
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
import type { UserRole } from '@/types/app'

interface SidebarProps {
  currentRole: UserRole
  isDirectorView: boolean
}

export function Sidebar({ currentRole: _currentRole, isDirectorView }: SidebarProps) {
  const [productOpen, setProductOpen] = useState(true)
  const [leadOpen, setLeadOpen] = useState(true)
  const [customerOpen, setCustomerOpen] = useState(true)
  const [opportunityOpen, setOpportunityOpen] = useState(true)
  const [projectOpen, setProjectOpen] = useState(true)
  const [fcstOpen, setFcstOpen] = useState(true)
  const [orderInventoryOpen, setOrderInventoryOpen] = useState(true)
  const location = useLocation()
  void _currentRole
  const isProductMatrixPage = location.pathname.startsWith('/product-matrix')
  const isMarketingLeadPage = location.pathname.startsWith('/marketing/lead-management')
  const isMarketingCustomerPage = location.pathname.startsWith('/marketing/customer-management')
  const isProductInboundActive = location.pathname.startsWith(PRODUCT_MATRIX_ROUTE)
  const isProductSolutionsActive = location.pathname.startsWith(PRODUCT_SOLUTIONS_ROUTE)
  const isMarketingPublicActive = location.pathname.startsWith(MARKETING_PUBLIC_LEADS_ROUTE)
  const isMarketingMyActive = location.pathname.startsWith(MARKETING_MY_LEADS_ROUTE)
  const isMarketingCustomerListActive = location.pathname.startsWith(MARKETING_CUSTOMER_LIST_ROUTE)
  const isMarketingMyCustomerActive = location.pathname.startsWith(MARKETING_MY_CUSTOMERS_ROUTE)
  const isMarketingPage = isMarketingLeadPage || isMarketingCustomerPage
  const isProjectPage = location.pathname.startsWith(PROJECT_LIST_ROUTE)
  const isOrderInventoryPage = location.pathname.startsWith(ORDER_INVENTORY_MANAGEMENT_ROUTE)
  return (
    <aside className="sidebar">
      <nav className="sidebar-nav">
        {isProductMatrixPage && (
          <div className={`nav-group ${productOpen ? 'is-open' : ''}`}>
            <button type="button" className="nav-link nav-folder" onClick={() => setProductOpen((value) => !value)}>
              <span className="nav-main">
                <Package size={15} />
                <span>产品管理</span>
              </span>
              <ChevronDown size={14} className="nav-arrow" />
            </button>

            <div className="nav-children">
              <Link to={PRODUCT_MATRIX_ROUTE} className={`nav-link nav-child ${isProductInboundActive ? 'is-active' : ''}`}>
                <span>产品列表</span>
              </Link>
              <Link to={PRODUCT_SOLUTIONS_ROUTE} className={`nav-link nav-child ${isProductSolutionsActive ? 'is-active' : ''}`}>
                <span>解决方案</span>
              </Link>
            </div>
          </div>
        )}

        {isMarketingPage && (
          <>
            <div className={`nav-group ${leadOpen ? 'is-open' : ''}`}>
              <button type="button" className="nav-link nav-folder" onClick={() => setLeadOpen((value) => !value)}>
                <span className="nav-main">
                  <BriefcaseBusiness size={15} />
                  <span>线索管理</span>
                </span>
                <ChevronDown size={14} className="nav-arrow" />
              </button>

              <div className="nav-children">
                <Link to={MARKETING_PUBLIC_LEADS_ROUTE} className={`nav-link nav-child ${isMarketingPublicActive ? 'is-active' : ''}`}>
                  <span>线索公海</span>
                </Link>
                <Link to={MARKETING_MY_LEADS_ROUTE} className={`nav-link nav-child ${isMarketingMyActive ? 'is-active' : ''}`}>
                  <span>我的线索</span>
                </Link>
              </div>
            </div>

            <div className={`nav-group ${customerOpen ? 'is-open' : ''}`}>
              <button type="button" className="nav-link nav-folder" onClick={() => setCustomerOpen((value) => !value)}>
                <span className="nav-main">
                  <Users size={15} />
                  <span>客户管理</span>
                </span>
                <ChevronDown size={14} className="nav-arrow" />
              </button>

              <div className="nav-children">
                <Link to={MARKETING_CUSTOMER_LIST_ROUTE} className={`nav-link nav-child ${isMarketingCustomerListActive ? 'is-active' : ''}`}>
                  <span>客户列表</span>
                </Link>
                <Link to={MARKETING_MY_CUSTOMERS_ROUTE} className={`nav-link nav-child ${isMarketingMyCustomerActive ? 'is-active' : ''}`}>
                  <span>我的客户</span>
                </Link>
              </div>
            </div>
          </>
        )}

        {isProjectPage && (
          <div className={`nav-group ${projectOpen ? 'is-open' : ''}`}>
            <button type="button" className="nav-link nav-folder" onClick={() => setProjectOpen((value) => !value)}>
              <span className="nav-main">
                <FolderKanban size={15} />
                <span>项目管理</span>
              </span>
              <ChevronDown size={14} className="nav-arrow" />
            </button>

            <div className="nav-children">
              <Link to={PROJECT_LIST_ROUTE} className={`nav-link nav-child ${location.pathname.startsWith(PROJECT_LIST_ROUTE) ? 'is-active' : ''}`}>
                <span>项目列表</span>
              </Link>
            </div>
          </div>
        )}

        {isOrderInventoryPage && (
          <>
            <div className={`nav-group ${fcstOpen ? 'is-open' : ''}`}>
              <button type="button" className="nav-link nav-folder" onClick={() => setFcstOpen((value) => !value)}>
                <span className="nav-main">
                  <ScrollText size={15} />
                  <span>FCST 管理</span>
                </span>
                <ChevronDown size={14} className="nav-arrow" />
              </button>

              <div className="nav-children">
                <Link to={ORDER_INVENTORY_FCST_ROUTE} className={`nav-link nav-child ${(location.pathname === ORDER_INVENTORY_FCST_ROUTE || location.pathname.startsWith(`${ORDER_INVENTORY_FCST_ROUTE}/detail/`)) ? 'is-active' : ''}`}>
                  <span>销售计划</span>
                </Link>
                <Link to={ORDER_INVENTORY_FCST_FORECAST_ROUTE} className={`nav-link nav-child ${location.pathname.startsWith(ORDER_INVENTORY_FCST_FORECAST_ROUTE) ? 'is-active' : ''}`}>
                  <span>计划预测</span>
                </Link>
              </div>
            </div>

            <div className={`nav-group ${orderInventoryOpen ? 'is-open' : ''}`}>
              <button type="button" className="nav-link nav-folder" onClick={() => setOrderInventoryOpen((value) => !value)}>
                <span className="nav-main">
                  <Package size={15} />
                  <span>订单库存管理</span>
                </span>
                <ChevronDown size={14} className="nav-arrow" />
              </button>

              <div className="nav-children">
                <Link to={ORDER_INVENTORY_INVENTORY_ROUTE} className={`nav-link nav-child ${location.pathname.startsWith(ORDER_INVENTORY_INVENTORY_ROUTE) ? 'is-active' : ''}`}>
                  <span>库存查询</span>
                </Link>
              </div>
            </div>
          </>
        )}

        {!isProductMatrixPage && !isMarketingPage && !isProjectPage && !isOrderInventoryPage && (
          <div className={`nav-group ${opportunityOpen ? 'is-open' : ''}`}>
            <button type="button" className="nav-link nav-folder" onClick={() => setOpportunityOpen((value) => !value)}>
              <span className="nav-main">
                <BriefcaseBusiness size={15} />
                <span>商机管理</span>
              </span>
              <ChevronDown size={14} className="nav-arrow" />
            </button>

            <div className="nav-children">
              <Link to={OPPORTUNITY_LIST_ROUTE} className={`nav-link nav-child ${location.pathname.startsWith(OPPORTUNITY_LIST_ROUTE) ? 'is-active' : ''}`}>
                <span>商机列表</span>
              </Link>
              <Link to={OPPORTUNITY_MY_ROUTE} className={`nav-link nav-child ${location.pathname.startsWith(OPPORTUNITY_MY_ROUTE) || location.pathname.startsWith(OPPORTUNITY_CONVERSION_ROUTE) || location.pathname.startsWith('/my-leads') ? 'is-active' : ''}`}>
                <span>我的商机</span>
              </Link>
            </div>
          </div>
        )}
      </nav>
    </aside>
  )
}
