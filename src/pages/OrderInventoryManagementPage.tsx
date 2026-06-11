import { useEffect, useMemo, useState } from 'react'
import { Download, MoreVertical, RefreshCw, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getFcstDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import { getOpportunitySolutionName } from '@/utils/opportunity'
import {
  buildCustomerOptions,
  buildInventoryRows,
  buildMaterialOptions,
  buildProjectOptions,
  BUSINESS_UNITS,
  type FcstPlanItem,
  getFcstStatusText,
  persistFcstPlans,
  readStoredFcstPlans,
  SHIPPING_MODES,
} from '@/utils/orderInventory'

export default function OrderInventoryManagementPage({ mode = 'fcst' }: { mode?: 'fcst' | 'forecast' | 'inventory' }) {
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const projects = useAppStore((state) => state.projects)
  const opportunities = useAppStore((state) => state.opportunities)
  const pushToast = useAppStore((state) => state.pushToast)

  const [fcstDialogOpen, setFcstDialogOpen] = useState(false)
  const [fcstActionMenuOpen, setFcstActionMenuOpen] = useState(false)
  const [fcstBusinessUnit, setFcstBusinessUnit] = useState(BUSINESS_UNITS[0])
  const [fcstCustomerId, setFcstCustomerId] = useState(0)
  const [fcstProjectId, setFcstProjectId] = useState('')
  const [fcstMaterialCode, setFcstMaterialCode] = useState('')
  const [fcstShippingMode, setFcstShippingMode] = useState(SHIPPING_MODES[0])
  const [fcstUnitPrice, setFcstUnitPrice] = useState('')
  const [fcstPlanQuantity, setFcstPlanQuantity] = useState('')
  const [fcstKeyword, setFcstKeyword] = useState('')
  const [fcstProjectStatusFilter, setFcstProjectStatusFilter] = useState('')
  const [fcstRangeStart, setFcstRangeStart] = useState('')
  const [fcstRangeEnd, setFcstRangeEnd] = useState('')
  const [inventoryKeyword, setInventoryKeyword] = useState('')
  const [inventoryProductLine, setInventoryProductLine] = useState('')
  const [fcstPlans, setFcstPlans] = useState(() => readStoredFcstPlans(projects, opportunities))
  const inventoryRows = useMemo(() => buildInventoryRows(opportunities), [opportunities])

  useEffect(() => {
    const titleMap = {
      fcst: '销售计划',
      forecast: '销售计划预测',
      inventory: '库存查询',
    } satisfies Record<'fcst' | 'forecast' | 'inventory', string>
    document.title = `${titleMap[mode]} - AI营销管理平台`
  }, [mode])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest('.public-lead-menu')) {
        setFcstActionMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const customerOptions = useMemo(() => buildCustomerOptions(leads, customerLeadIds), [customerLeadIds, leads])
  const projectOptions = useMemo(() => buildProjectOptions(projects), [projects])
  const materialOptions = useMemo(() => buildMaterialOptions(opportunities), [opportunities])

  const fcstRows = useMemo(() => fcstPlans.filter((item) => {
    const keywordMatched = !fcstKeyword.trim() || [
      item.directCustomer,
      item.projectName,
      item.materialCode,
    ].join('').includes(fcstKeyword.trim())
    const statusMatched = !fcstProjectStatusFilter || projects.find((project) => project.id === item.projectId)?.status === fcstProjectStatusFilter
    const rangeMatched = (!fcstRangeStart || item.orderDate >= fcstRangeStart) && (!fcstRangeEnd || item.orderDate <= fcstRangeEnd)
    return keywordMatched && statusMatched && rangeMatched
  }), [fcstKeyword, fcstPlans, fcstProjectStatusFilter, fcstRangeEnd, fcstRangeStart, projects])

  const inventoryFilteredRows = useMemo(() => inventoryRows.filter((item) => {
    const keywordMatched = !inventoryKeyword.trim() || [
      item.productName,
      item.materialCode,
    ].join('').includes(inventoryKeyword.trim())
    const productLineMatched = !inventoryProductLine || item.productLine === inventoryProductLine
    return keywordMatched && productLineMatched
  }), [inventoryKeyword, inventoryProductLine, inventoryRows])

  const forecastProductGroups = useMemo(() => {
    const projectMap = new Map(projects.map((item) => [item.id, item]))
    const opportunityMap = new Map(opportunities.map((item) => [item.id, item]))
    const summaryMap = new Map<string, {
      key: string
      productId: string
      productName: string
      materialCodes: Set<string>
      totalQuantity: number
      synced: boolean
      businessUnits: Map<string, {
        businessUnit: string
        customers: Array<{
          planId: string
          directCustomer: string
          planQuantity: number
          decisionQuantity: number
        }>
      }>
    }>()
    fcstPlans.forEach((item) => {
      const project = projectMap.get(item.projectId)
      const opportunity = project ? opportunityMap.get(project.opportunityId) : undefined
      const primaryProduct = opportunity?.products[0]
      const productId = primaryProduct?.id || opportunity?.solutionId || project?.opportunityId || item.projectId
      const productName = primaryProduct?.productName || (opportunity ? getOpportunitySolutionName(opportunity) : item.productLine)
      const key = getForecastProductGroupKey(productId)
      const current = summaryMap.get(key)
      if (!current) {
        summaryMap.set(key, {
          key,
          productId,
          productName,
          materialCodes: new Set([item.materialCode]),
          totalQuantity: item.planQuantity,
          synced: item.status === 'synced',
          businessUnits: new Map([
            [item.businessUnit, {
              businessUnit: item.businessUnit,
              customers: [{
                planId: item.id,
                directCustomer: item.directCustomer,
                planQuantity: item.planQuantity,
                decisionQuantity: item.decisionQuantity,
              }],
            }],
          ]),
        })
        return
      }
      current.materialCodes.add(item.materialCode)
      current.totalQuantity += item.planQuantity
      current.synced = current.synced && item.status === 'synced'
      const businessUnitGroup = current.businessUnits.get(item.businessUnit)
      if (businessUnitGroup) {
        businessUnitGroup.customers.push({
          planId: item.id,
          directCustomer: item.directCustomer,
          planQuantity: item.planQuantity,
          decisionQuantity: item.decisionQuantity,
        })
      } else {
        current.businessUnits.set(item.businessUnit, {
          businessUnit: item.businessUnit,
          customers: [{
            planId: item.id,
            directCustomer: item.directCustomer,
            planQuantity: item.planQuantity,
            decisionQuantity: item.decisionQuantity,
          }],
        })
      }
    })
    return Array.from(summaryMap.values()).map((item) => ({
      key: item.key,
      productId: item.productId,
      productName: item.productName,
      materialCodesText: Array.from(item.materialCodes).join('、'),
      totalQuantity: item.totalQuantity,
      synced: item.synced,
      businessUnits: Array.from(item.businessUnits.values()),
    }))
  }, [fcstPlans, opportunities, projects])

  const forecastSummaryRows = useMemo(() => forecastProductGroups.map((item) => ({
    key: item.key,
    productId: item.productId,
    productName: item.productName,
    materialCodesText: item.materialCodesText,
    totalQuantity: item.totalQuantity,
    decisionQuantityTotal: item.businessUnits.reduce(
      (sum, businessUnit) => sum + businessUnit.customers.reduce((customerSum, customer) => customerSum + customer.decisionQuantity, 0),
      0,
    ),
    synced: item.synced,
  })), [forecastProductGroups])

  const forecastProductTableRows = useMemo(() => forecastProductGroups.flatMap((group) => {
    const groupRows = group.businessUnits.flatMap((businessUnit) => (
      businessUnit.customers.map((customer, index) => ({
        planId: customer.planId,
        businessUnit: businessUnit.businessUnit,
        businessUnitRowSpan: businessUnit.customers.length,
        showBusinessUnit: index === 0,
        directCustomer: customer.directCustomer,
        planQuantity: customer.planQuantity,
        decisionQuantity: customer.decisionQuantity,
      }))
    ))

    return groupRows.map((row, index) => ({
      ...row,
      productId: group.productId,
      productName: group.productName,
      materialCodesText: group.materialCodesText,
      productRowSpan: groupRows.length,
      showProductMeta: index === 0,
    }))
  }), [forecastProductGroups])

  const forecastProductDisplayIdMap = useMemo(() => {
    const productNames = Array.from(new Set(forecastProductGroups.map((item) => item.productName)))
    return new Map(
      productNames.map((name, index) => [name, String(index + 1).padStart(4, '0')]),
    )
  }, [forecastProductGroups])

  const handleDecisionQuantityChange = (planId: string, value: string) => {
    const quantity = Number(value)
    const nextPlans = fcstPlans.map((item) => (
      item.id === planId
        ? { ...item, decisionQuantity: Number.isNaN(quantity) ? 0 : quantity }
        : item
    ))
    setFcstPlans(nextPlans)
    persistFcstPlans(nextPlans)
  }

  const syncAllForecastProductsToHub = () => {
    const pendingRows = forecastSummaryRows.filter((item) => !item.synced)
    if (pendingRows.length === 0) {
      pushToast('warning', '当前没有待同步的计划预测。')
      return
    }

    const nextPlans = fcstPlans.map((item) => (
      item.status !== 'synced'
        ? { ...item, status: 'synced' as const }
        : item
    ))

    setFcstPlans(nextPlans)
    persistFcstPlans(nextPlans)
    pushToast('success', `已将 ${pendingRows.length} 个产品预测同步至 HUB 系统。`)
  }

  const resetFcstForm = () => {
    setFcstBusinessUnit(BUSINESS_UNITS[0])
    setFcstCustomerId(customerOptions[0]?.id || 0)
    setFcstProjectId(projectOptions[0]?.id || '')
    setFcstMaterialCode('')
    setFcstShippingMode(SHIPPING_MODES[0])
    setFcstUnitPrice('')
    setFcstPlanQuantity('')
  }

  const openFcstDialog = () => {
    resetFcstForm()
    setFcstDialogOpen(true)
  }

  const handleProjectChange = (value: string) => {
    setFcstProjectId(value)
    const selectedProject = projectOptions.find((item) => item.id === value)
    if (!selectedProject) {
      return
    }
    setFcstCustomerId(selectedProject.customerId)
    const material = materialOptions.find((item) => item.opportunityId === selectedProject.opportunityId)
    setFcstMaterialCode(material?.code || '')
  }

  const submitFcstPlan = () => {
    const selectedProject = projects.find((item) => item.id === fcstProjectId)
    const selectedCustomer = customerOptions.find((item) => item.id === fcstCustomerId)
    const selectedOpportunity = opportunities.find((item) => item.id === selectedProject?.opportunityId)
    const price = Number(fcstUnitPrice)
    const quantity = Number(fcstPlanQuantity)

    if (!selectedProject || !selectedCustomer || !fcstMaterialCode || Number.isNaN(price) || price <= 0 || Number.isNaN(quantity) || quantity <= 0) {
      pushToast('warning', '请完整填写销售计划信息。')
      return
    }

    const nextPlan: FcstPlanItem = {
      id: `fcst-${Date.now()}`,
      businessUnit: fcstBusinessUnit,
      directCustomer: selectedCustomer.label,
      customerId: selectedCustomer.id,
      projectId: selectedProject.id,
      projectName: selectedProject.name,
      materialCode: fcstMaterialCode,
      shippingMode: fcstShippingMode,
      unitPrice: price,
      planQuantity: quantity,
      country: '中国',
      region: fcstBusinessUnit.includes('海外') ? '海外' : '国内',
      customerType: '老客户',
      isOversea: fcstBusinessUnit.includes('海外') ? '是' : '否',
      productLine: selectedOpportunity ? getOpportunitySolutionName(selectedOpportunity) : '项目关联产品',
      platform: 'X86',
      cpu: 'Intel i7',
      memory: '16GB',
      orderDate: new Date().toISOString().slice(0, 10),
      status: 'pending_review',
      decisionQuantity: Math.round(quantity * 0.85),
      createdBy: currentUser?.name || '当前用户',
      createdAt: new Date().toISOString(),
    }

    const nextPlans = [nextPlan, ...fcstPlans]
    setFcstPlans(nextPlans)
    persistFcstPlans(nextPlans)
    setFcstDialogOpen(false)
    pushToast('success', '销售计划已创建，待新业务线上营销中心审核。')
    navigate(getFcstDetailRoute(nextPlan.id))
  }

  const exportTable = (label: string, rows: string[][], headers: string[]) => {
    const html = `
      <table>
        <thead><tr>${headers.map((item) => `<th>${item}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((row) => `<tr>${row.map((item) => `<td>${escapeCell(item)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    `
    const blob = new Blob([`\ufeff${html}`], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${label}_${Date.now()}.xls`
    link.click()
    URL.revokeObjectURL(url)
    pushToast('success', `已导出${label}数据。`)
  }

  return (
    <div className="lead-page">
      {mode === 'fcst' ? (
        <>
          <section className="toolbar-card fcst-toolbar-card">
            <div className="public-lead-menu fcst-toolbar-menu">
              <button
                type="button"
                className="icon-btn"
                aria-label="更多操作"
                title="更多操作"
                onClick={() => setFcstActionMenuOpen((prev) => !prev)}
              >
                <MoreVertical size={16} />
              </button>
              {fcstActionMenuOpen && (
                <div className="public-lead-menu-panel">
                  <button
                    type="button"
                    className="dropdown-link"
                    onClick={() => {
                      setFcstActionMenuOpen(false)
                      exportTable('FCST管理', fcstRows.map((item) => [
                        item.id,
                        item.businessUnit,
                        item.directCustomer,
                        item.projectName,
                        item.materialCode,
                        item.orderDate,
                        `${item.planQuantity}`,
                      ]), ['计划ID', '事业部', '直接客户', '祥承项目', '整机料号', '下单时间', '销售计划数量'])
                    }}
                  >
                    <Download size={16} />
                    <span>批量导出</span>
                  </button>
                </div>
              )}
            </div>
            <div className="toolbar-filters public-lead-filters-inline product-filter-grid">
              <label className="search-box product-filter-field search-box-field">
                <span>关键词搜索</span>
                <div className="search-box-input-wrap">
                  <Search size={16} />
                  <input value={fcstKeyword} onChange={(event) => setFcstKeyword(event.target.value)} placeholder="搜索客户/项目/料号" />
                </div>
              </label>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setFcstBusinessUnit(BUSINESS_UNITS[0])
                  setFcstRangeStart('')
                  setFcstRangeEnd('')
                  setFcstProjectStatusFilter('')
                  setFcstKeyword('')
                }}
                aria-label="一键重置"
                title="一键重置"
              >
                <RefreshCw size={16} />
              </button>
            </div>
            <div className="toolbar-action-row">
              <div className="toolbar-actions toolbar-actions-right">
                <button type="button" className="primary-btn toolbar-solid-btn" onClick={openFcstDialog}>新增销售计划</button>
                <button type="button" className="primary-btn toolbar-solid-btn" onClick={() => pushToast('success', '已同步至 HUB 系统。')}>
                  <RefreshCw size={16} />
                  <span>同步至HUB系统</span>
                </button>
              </div>
            </div>
          </section>

          <section className="table-card">
            <div className="table-card-header">
              <div className="title-row">
                <h2>FCST数据表格</h2>
                <span className="count-tag">共 {fcstRows.length} 条</span>
              </div>
            </div>
            <div className="table-scroll">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>计划ID</th>
                    <th>事业部</th>
                    <th>直接客户</th>
                    <th>祥承项目</th>
                    <th>整机料号</th>
                    <th>出货方式</th>
                    <th>单价(RMB/未税)</th>
                    <th>下单时间</th>
                    <th>销售计划数量</th>
                    <th>状态</th>
                    <th className="actions-col">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {fcstRows.length === 0 && (
                    <tr>
                      <td colSpan={11}><div className="table-empty"><strong>暂无销售计划</strong></div></td>
                    </tr>
                  )}
                  {fcstRows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td>{item.businessUnit}</td>
                      <td className="cell-strong">{item.directCustomer}</td>
                      <td>{item.projectName}</td>
                      <td>{item.materialCode}</td>
                      <td>{item.shippingMode}</td>
                      <td>{item.unitPrice.toLocaleString('zh-CN')}</td>
                      <td>{item.orderDate}</td>
                      <td>{item.planQuantity}</td>
                      <td><span className="status-badge status-following">{getFcstStatusText(item.status)}</span></td>
                      <td className="actions-col">
                        <button type="button" className="table-link table-link-centered" onClick={() => navigate(getFcstDetailRoute(item.id))}>详情</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

        </>
      ) : mode === 'forecast' ? (
        <>
          <section className="table-card">
            <div className="table-card-header">
              <div className="title-row">
                <h2>销售计划预测</h2>
                <span className="count-tag">共 {forecastProductGroups.length} 个产品模块</span>
              </div>
            </div>
            <div className="forecast-board-shell">
              <div className="forecast-product-list">
                <div className="table-scroll">
                  <table className="lead-table forecast-product-table">
                    <thead>
                      <tr>
                        <th>产品 ID</th>
                        <th>产品</th>
                        <th>物料号</th>
                        <th>事业部</th>
                        <th>客户</th>
                        <th className="actions-col">详情</th>
                        <th>数量</th>
                        <th>决策数量</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecastProductTableRows.length === 0 && (
                        <tr>
                          <td colSpan={8}>
                            <div className="table-empty forecast-empty">
                              <strong>暂无预测数据</strong>
                            </div>
                          </td>
                        </tr>
                      )}
                      {forecastProductTableRows.map((row) => (
                        <tr key={row.planId}>
                          {row.showProductMeta && <td rowSpan={row.productRowSpan}>{getForecastDisplayProductId(row.productName, forecastProductDisplayIdMap)}</td>}
                          {row.showProductMeta && <td rowSpan={row.productRowSpan} className="cell-strong">{row.productName}</td>}
                          {row.showProductMeta && <td rowSpan={row.productRowSpan}>{row.materialCodesText}</td>}
                          {row.showBusinessUnit && <td rowSpan={row.businessUnitRowSpan}>{row.businessUnit}</td>}
                          <td>{row.directCustomer}</td>
                          <td className="actions-col">
                            <button type="button" className="table-link table-link-centered" onClick={() => navigate(getFcstDetailRoute(row.planId))}>详情</button>
                          </td>
                          <td>{row.planQuantity} 台</td>
                          <td>
                            <input
                              className="fcst-decision-input"
                              value={`${row.decisionQuantity}`}
                              onChange={(event) => handleDecisionQuantityChange(row.planId, event.target.value.replace(/[^\d]/g, ''))}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="forecast-summary-card">
                <div className="title-row">
                  <h2>汇总数量</h2>
                  <span className="count-tag">共 {forecastSummaryRows.length} 条</span>
                </div>
                <div className="table-scroll">
                  <table className="lead-table">
                    <thead>
                      <tr>
                        <th>产品 ID</th>
                        <th>产品</th>
                        <th>物料号</th>
                        <th>决策数量</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecastSummaryRows.length === 0 && (
                        <tr>
                          <td colSpan={4}>
                            <div className="table-empty forecast-empty">
                              <strong>暂无汇总数据</strong>
                            </div>
                          </td>
                        </tr>
                      )}
                      {forecastSummaryRows.map((item) => (
                        <tr key={item.key}>
                          <td>{getForecastDisplayProductId(item.productName, forecastProductDisplayIdMap)}</td>
                          <td className="cell-strong">{item.productName}</td>
                          <td>{item.materialCodesText}</td>
                          <td>{item.decisionQuantityTotal}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="forecast-summary-footer">
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={syncAllForecastProductsToHub}
                    disabled={forecastSummaryRows.length === 0 || forecastSummaryRows.every((item) => item.synced)}
                  >
                    同步到HUB 系统
                  </button>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="toolbar-card">
            <div className="toolbar-filters">
              <label className="search-box product-filter-field search-box-field">
                <span>关键词搜索</span>
                <div className="search-box-input-wrap">
                  <Search size={16} />
                  <input value={inventoryKeyword} onChange={(event) => setInventoryKeyword(event.target.value)} placeholder="搜索产品名称/整机料号" />
                </div>
              </label>
              <label className="field-block product-filter-field">
                <span>产品线</span>
                <select value={inventoryProductLine} onChange={(event) => setInventoryProductLine(event.target.value)}>
                  <option value="">全部产品线</option>
                  {Array.from(new Set(inventoryRows.map((item) => item.productLine))).map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="toolbar-action-row">
              <div className="toolbar-actions toolbar-actions-left">
                <button type="button" className="secondary-btn" onClick={() => {
                  setInventoryKeyword('')
                  setInventoryProductLine('')
                }}
                >
                  一键重置
                </button>
              </div>
            </div>
          </section>

          <section className="table-card">
            <div className="table-card-header">
              <div className="title-row">
                <h2>库存查询</h2>
                <span className="count-tag">共 {inventoryFilteredRows.length} 条</span>
              </div>
            </div>
            <div className="table-scroll">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>整机料号</th>
                    <th>产品名称</th>
                    <th>规格</th>
                    <th>产品线</th>
                    <th>库存数量</th>
                    <th>在途数量</th>
                    <th>可用数量</th>
                    <th>安全库存</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryFilteredRows.length === 0 && (
                    <tr>
                      <td colSpan={8}><div className="table-empty"><strong>暂无库存数据</strong></div></td>
                    </tr>
                  )}
                  {inventoryFilteredRows.map((item, index) => {
                    const isLowStock = item.availableQuantity < item.safetyStock
                    return (
                      <tr key={`${item.materialCode}-${item.productName}-${index}`}>
                        <td>{item.materialCode}</td>
                        <td className="cell-strong">{item.productName}</td>
                        <td>{item.spec}</td>
                        <td>{item.productLine}</td>
                        <td>{item.stockQuantity}</td>
                        <td>{item.inTransitQuantity}</td>
                        <td className={isLowStock ? 'inventory-low-stock' : ''}>{item.availableQuantity}</td>
                        <td>{item.safetyStock}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <Dialog
        open={fcstDialogOpen}
        title="新增销售计划"
        onClose={() => setFcstDialogOpen(false)}
        panelClassName="lead-dialog-panel public-create-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setFcstDialogOpen(false)}>取消</button>
            <button type="button" className="primary-btn" onClick={submitFcstPlan}>提交销售计划</button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
            <label className="field-block">
              <span className="field-label required">事业部</span>
              <select value={fcstBusinessUnit} onChange={(event) => setFcstBusinessUnit(event.target.value)}>
                {BUSINESS_UNITS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">直接客户</span>
              <select value={fcstCustomerId} onChange={(event) => setFcstCustomerId(Number(event.target.value))}>
                <option value={0}>请选择直接客户</option>
                {customerOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">祥承项目</span>
              <select value={fcstProjectId} onChange={(event) => handleProjectChange(event.target.value)}>
                <option value="">请选择祥承项目</option>
                {projectOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">整机料号</span>
              <select value={fcstMaterialCode} onChange={(event) => setFcstMaterialCode(event.target.value)}>
                <option value="">请选择整机料号</option>
                {materialOptions.map((item) => <option key={`${item.opportunityId}-${item.code}`} value={item.code}>{item.code}</option>)}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">出货方式</span>
              <select value={fcstShippingMode} onChange={(event) => setFcstShippingMode(event.target.value)}>
                {SHIPPING_MODES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">单价(RMB/未税)</span>
              <input value={fcstUnitPrice} onChange={(event) => setFcstUnitPrice(event.target.value)} placeholder="请输入单价" />
            </label>
            <label className="field-block">
              <span className="field-label required">销售计划数量</span>
              <input value={fcstPlanQuantity} onChange={(event) => setFcstPlanQuantity(event.target.value)} placeholder="请输入计划数量" />
            </label>
            <div className="lead-dialog-inline-summary">
              <strong>发起人：{currentUser?.name || '当前用户'}</strong>
              <span>系统自动补齐客户国家、区域、新老客户、平台、CPU、内存和下单时间等信息。</span>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function escapeCell(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function getForecastProductGroupKey(productId: string) {
  return productId
}

function getForecastDisplayProductId(productName: string, displayIdMap: Map<string, string>) {
  return displayIdMap.get(productName) || '0000'
}
