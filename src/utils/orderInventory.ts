import type { LeadItem, OpportunityItem, ProjectItem } from '@/types/app'
import { getOpportunitySolutionName } from '@/utils/opportunity'

const FCST_PLANS_KEY = 'ai-marketing-fcst-plans'
const DEMO_FCST_CUSTOMER_NAMES = ['星火科技', '海康医疗', '远景零售', '北辰制造', '云启教育', '安澜能源']

export type FcstPlanStatus = 'pending_review' | 'synced'

export interface FcstPlanItem {
  id: string
  businessUnit: string
  directCustomer: string
  customerId: number
  projectId: string
  projectName: string
  materialCode: string
  shippingMode: string
  unitPrice: number
  planQuantity: number
  country: string
  region: string
  customerType: string
  isOversea: string
  productLine: string
  platform: string
  cpu: string
  memory: string
  orderDate: string
  status: FcstPlanStatus
  decisionQuantity: number
  createdBy: string
  createdAt: string
}

export interface InventoryItem {
  materialCode: string
  productName: string
  spec: string
  productLine: string
  stockQuantity: number
  inTransitQuantity: number
  availableQuantity: number
  safetyStock: number
}

export const BUSINESS_UNITS = ['华东事业部', '华南事业部', '海外事业部']
export const SHIPPING_MODES = ['直发客户', '仓储发货', '委外代发']

export function getFcstStatusText(status: FcstPlanStatus) {
  return status === 'synced' ? '已同步' : '待审核'
}

export function readStoredFcstPlans(projects: ProjectItem[], opportunities: OpportunityItem[]) {
  try {
    const raw = localStorage.getItem(FCST_PLANS_KEY)
    if (!raw) {
      const seeded = normalizeDemoFcstPlans(buildInitialFcstPlans(projects, opportunities))
      persistFcstPlans(seeded)
      return seeded
    }

    const parsed = JSON.parse(raw) as FcstPlanItem[]
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = normalizeDemoFcstPlans(buildInitialFcstPlans(projects, opportunities))
      persistFcstPlans(seeded)
      return seeded
    }

    return normalizeDemoFcstPlans(parsed)
  } catch {
    const seeded = normalizeDemoFcstPlans(buildInitialFcstPlans(projects, opportunities))
    persistFcstPlans(seeded)
    return seeded
  }
}

export function persistFcstPlans(plans: FcstPlanItem[]) {
  localStorage.setItem(FCST_PLANS_KEY, JSON.stringify(plans))
}

export function buildInventoryRows(opportunities: OpportunityItem[]) {
  return opportunities.slice(0, 8).map((item, index) => {
    const stockQuantity = 120 - index * 14
    const inTransitQuantity = 35 + index * 6
    const safetyStock = 60 - index * 4
    return {
      materialCode: `MAT-${item.id.slice(-6).toUpperCase()}`,
      productName: getOpportunitySolutionName(item),
      spec: `${getOpportunitySolutionName(item)} 标准版 / 16GB / 512GB`,
      productLine: getOpportunitySolutionName(item),
      stockQuantity,
      inTransitQuantity,
      availableQuantity: stockQuantity + inTransitQuantity - 40,
      safetyStock,
    } satisfies InventoryItem
  })
}

export function buildCustomerOptions(leads: LeadItem[], customerLeadIds: number[]) {
  const customerIdSet = new Set(customerLeadIds)
  return leads
    .filter((item) => customerIdSet.has(item.id))
    .map((item) => ({ id: item.id, label: item.company || item.name || `客户${item.id}` }))
}

export function buildProjectOptions(projects: ProjectItem[]) {
  return projects.map((item) => ({
    id: item.id,
    label: item.name,
    customerId: item.customerId,
    opportunityId: item.opportunityId,
  }))
}

export function buildMaterialOptions(opportunities: OpportunityItem[]) {
  return opportunities.map((item) => ({
    opportunityId: item.id,
    code: `MAT-${item.id.slice(-6).toUpperCase()}`,
    productLine: getOpportunitySolutionName(item),
  }))
}

function buildInitialFcstPlans(projects: ProjectItem[], opportunities: OpportunityItem[]) {
  return projects.slice(0, 4).map((project, index) => {
    const opportunity = opportunities.find((item) => item.id === project.opportunityId)
    const now = shiftDate(new Date().toISOString().slice(0, 10), index * -7)
    return {
      id: `fcst-init-${index + 1}`,
      businessUnit: BUSINESS_UNITS[index % BUSINESS_UNITS.length],
      directCustomer: project.customerName,
      customerId: project.customerId,
      projectId: project.id,
      projectName: project.name,
      materialCode: `MAT-${project.id.slice(-6).toUpperCase()}`,
      shippingMode: SHIPPING_MODES[index % SHIPPING_MODES.length],
      unitPrice: 12800 + index * 1200,
      planQuantity: 80 + index * 30,
      country: '中国',
      region: index === 2 ? '海外' : '国内',
      customerType: index === 0 ? '新客户' : '老客户',
      isOversea: index === 2 ? '是' : '否',
      productLine: opportunity ? getOpportunitySolutionName(opportunity) : '项目关联产品',
      platform: 'X86',
      cpu: 'Intel i7',
      memory: '16GB',
      orderDate: now,
      status: index === 0 ? 'pending_review' : 'synced',
      decisionQuantity: Math.round((80 + index * 30) * 0.85),
      createdBy: '系统初始化',
      createdAt: now,
    } satisfies FcstPlanItem
  })
}

function normalizeDemoFcstPlans(plans: FcstPlanItem[]) {
  let demoIndex = 0
  return plans.map((item) => {
    if (!item.id.startsWith('fcst-init-') && item.createdBy !== '系统初始化') {
      return item
    }

    const nextCustomerName = DEMO_FCST_CUSTOMER_NAMES[demoIndex % DEMO_FCST_CUSTOMER_NAMES.length]
    demoIndex += 1
    return {
      ...item,
      directCustomer: nextCustomerName,
    }
  })
}

function shiftDate(date: string, offsetDays: number) {
  const target = new Date(date)
  target.setDate(target.getDate() + offsetDays)
  return target.toISOString().slice(0, 10)
}
