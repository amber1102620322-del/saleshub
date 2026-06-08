import type {
  FollowRecord,
  LeadItem,
  OpportunityItem,
  OpportunityOrderItem,
  OpportunityProductItem,
  OpportunityProjectItem,
  OpportunityStage,
  OpportunityStageProgressItem,
} from '@/types/app'
import { getSolutionProducts, readStoredProductSolutions } from '@/data/productSolutions'

export const opportunityStageOptions: Array<{ value: OpportunityStage, label: string }> = [
  { value: 'requirements_confirmation', label: '需求确认' },
  { value: 'solution_planning', label: '方案制定' },
  { value: 'quote_negotiation', label: '报价议价' },
  { value: 'contract_signing', label: '合同签订' },
  { value: 'delivery_acceptance', label: '交付验收' },
]

export function getOpportunityStageText(stage: OpportunityStage) {
  return opportunityStageOptions.find((item) => item.value === stage)?.label ?? '需求确认'
}

export function formatCurrency(value: number) {
  return `¥${value.toLocaleString('zh-CN')}`
}

export function buildOpportunityId(customerId: number, solutionName: string) {
  return `opp-${customerId}-${slugify(solutionName)}`
}

export function getOpportunitySolutionName(opportunity: Pick<OpportunityItem, 'solutionName' | 'productName'>) {
  return opportunity.solutionName || opportunity.productName || 'AI营销解决方案'
}

export function createOpportunityFromCustomerLead(lead: LeadItem): OpportunityItem {
  const solutionName = lead.productType || 'AI营销解决方案'
  const products = buildOpportunityProducts(lead, solutionName)
  const expectedAmount = products.reduce((sum, item) => sum + item.totalPrice, 0)
  const stage = mapLeadStatusToOpportunityStage(lead.status)

  return {
    id: buildOpportunityId(lead.id, solutionName),
    customerId: lead.id,
    customerName: lead.company || lead.name || `客户${lead.id}`,
    opportunityName: `${lead.company || lead.name || `客户${lead.id}`}${solutionName}商机`,
    ownerName: lead.customerOwnerName || '',
    pendingOwnerName: '',
    solutionName,
    productName: solutionName,
    stage,
    expectedAmount,
    expectedDealDate: getExpectedDealDate(lead),
    status: lead.status === 'closed' ? 'closed' : 'open',
    closeReason: lead.closeReason || '',
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    products,
    stageProgress: buildStageProgress(stage, lead.updatedAt),
    followRecords: lead.followRecords,
    relatedProjects: buildOpportunityProjects(lead),
    orderInfos: buildOpportunityOrders(lead, expectedAmount),
  }
}

export function createManualOpportunityFromCustomerLead(
  lead: LeadItem,
  payload: {
    opportunityName: string
    solutionId: string
    solutionName: string
    ownerName: string
    selectedFollowRecordIds: string[]
    stage: OpportunityStage
    unitPrice?: number
    quantity?: number
    totalPrice?: number
    expectedDealDate: string
  },
): OpportunityItem {
  const products = buildManualOpportunityProducts(
    lead,
    payload.solutionId,
    payload.solutionName,
    payload.unitPrice,
    payload.quantity,
    payload.totalPrice,
  )
  const createdAt = new Date().toISOString()
  const selectedFollowRecords = lead.followRecords.filter((item) => payload.selectedFollowRecordIds.includes(item.id))
  const ownerName = payload.ownerName.trim()
  const expectedAmount = payload.totalPrice && payload.totalPrice > 0
    ? payload.totalPrice
    : products.reduce((sum, item) => sum + item.totalPrice, 0)

  return {
    id: `opp-${lead.id}-${slugify(payload.solutionName)}-${Date.now()}`,
    customerId: lead.id,
    customerName: lead.company || lead.name || `客户${lead.id}`,
    opportunityName: payload.opportunityName,
    ownerName,
    pendingOwnerName: '',
    solutionId: payload.solutionId,
    solutionName: payload.solutionName,
    productName: payload.solutionName,
    stage: payload.stage,
    expectedAmount,
    expectedDealDate: payload.expectedDealDate,
    status: 'open',
    closeReason: '',
    createdAt,
    updatedAt: createdAt,
    products,
    stageProgress: buildStageProgress(payload.stage, createdAt),
    followRecords: selectedFollowRecords,
    relatedProjects: [],
    orderInfos: [],
  }
}

export function reconcileOpportunities(opportunities: OpportunityItem[], leads: LeadItem[], customerLeadIds: number[]) {
  const customerIds = new Set(customerLeadIds)
  const customerLeadMap = new Map(
    leads
      .filter((lead) => customerIds.has(lead.id))
      .map((lead) => [lead.id, lead]),
  )

  const persistedMap = new Map(opportunities.map((item) => [item.id, item]))
  const next: OpportunityItem[] = []
  const consumedIds = new Set<string>()

  customerLeadMap.forEach((lead) => {
    const base = createOpportunityFromCustomerLead(lead)
    const existed = persistedMap.get(base.id)
    if (!existed) {
      next.push(base)
      consumedIds.add(base.id)
      return
    }

    next.push({
      ...existed,
      customerName: base.customerName,
      opportunityName: existed.opportunityName || base.opportunityName,
      ownerName: lead.customerOwnerName || existed.ownerName,
      pendingOwnerName: lead.customerOwnerName ? '' : (existed.pendingOwnerName || ''),
      solutionId: existed.solutionId || '',
      solutionName: existed.solutionName || existed.productName || base.solutionName || base.productName,
      productName: existed.solutionName || existed.productName || base.solutionName || base.productName,
      expectedDealDate: existed.expectedDealDate || base.expectedDealDate,
      updatedAt: lead.updatedAt > existed.updatedAt ? lead.updatedAt : existed.updatedAt,
      followRecords: existed.followRecords.length > 0 ? existed.followRecords : base.followRecords,
      relatedProjects: existed.relatedProjects.length > 0 ? existed.relatedProjects : base.relatedProjects,
      orderInfos: existed.orderInfos.length > 0 ? existed.orderInfos : base.orderInfos,
      closeReason: existed.status === 'closed' ? existed.closeReason : '',
    })
    consumedIds.add(base.id)
  })

  opportunities.forEach((item) => {
    if (!customerIds.has(item.customerId) || consumedIds.has(item.id)) {
      return
    }
    next.push(item)
  })

  return next.sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
}

export function mapLeadStatusToOpportunityStage(status: LeadItem['status']): OpportunityStage {
  switch (status) {
    case 'wechat_added':
    case 'ready_to_contact':
      return 'requirements_confirmation'
    case 'following':
      return 'solution_planning'
    case 'project_established':
      return 'contract_signing'
    case 'closed':
      return 'quote_negotiation'
    default:
      return 'requirements_confirmation'
  }
}

export function createStageProgressFromStage(stage: OpportunityStage, updatedAt: string) {
  return buildStageProgress(stage, updatedAt)
}

function buildOpportunityProducts(lead: LeadItem, solutionName: string): OpportunityProductItem[] {
  const unitPrice = 12000 + (lead.id % 7) * 3000
  const quantity = 2 + (lead.id % 4)
  const spec = `${lead.industry || '通用行业'}标准版`

  return [
    {
      id: `${buildOpportunityId(lead.id, solutionName)}-product-1`,
      productName: solutionName,
      spec,
      unitPrice,
      quantity,
      totalPrice: unitPrice * quantity,
    },
  ]
}

function buildManualOpportunityProducts(
  lead: LeadItem,
  solutionId: string,
  solutionName: string,
  unitPrice?: number,
  quantity?: number,
  totalPrice?: number,
): OpportunityProductItem[] {
  const solution = readStoredProductSolutions().find((item) => item.id === solutionId)
  const solutionProducts = solution ? getSolutionProducts(solution) : []

  if (solutionProducts.length === 0) {
    const safeQuantity = quantity && quantity > 0 ? quantity : 1
    const safeUnitPrice = unitPrice && unitPrice > 0 ? unitPrice : totalPrice && totalPrice > 0 ? totalPrice : 0
    const safeTotalPrice = totalPrice && totalPrice > 0 ? totalPrice : safeUnitPrice * safeQuantity

    return [
      {
        id: solutionId || `manual-${lead.id}-${slugify(solutionName)}-product-1`,
        productName: solutionName,
        spec: `${lead.industry || '通用行业'}定制版`,
        unitPrice: safeUnitPrice,
        quantity: safeQuantity,
        totalPrice: safeTotalPrice,
      },
    ]
  }

  if (solutionProducts.length === 1) {
    const product = solutionProducts[0]
    const safeQuantity = quantity && quantity > 0 ? quantity : 1
    const safeUnitPrice = unitPrice && unitPrice > 0 ? unitPrice : product.unitPrice
    const safeTotalPrice = totalPrice && totalPrice > 0 ? totalPrice : safeUnitPrice * safeQuantity

    return [
      {
        id: product.id,
        productName: product.moduleName,
        spec: `${product.platform} / ${product.cpuModel} / ${product.memorySpec}`,
        unitPrice: safeUnitPrice,
        quantity: safeQuantity,
        totalPrice: safeTotalPrice,
      },
    ]
  }

  return solutionProducts.map((product) => ({
    id: product.id,
    productName: product.moduleName,
    spec: `${product.platform} / ${product.cpuModel} / ${product.memorySpec}`,
    unitPrice: product.unitPrice,
    quantity: 1,
    totalPrice: product.unitPrice,
  }))
}

function buildStageProgress(currentStage: OpportunityStage, updatedAt: string): OpportunityStageProgressItem[] {
  const currentIndex = opportunityStageOptions.findIndex((item) => item.value === currentStage)

  return opportunityStageOptions.map((item, index) => ({
    stage: item.value,
    status: index < currentIndex ? 'completed' : index === currentIndex ? 'current' : 'pending',
    completedAt: index <= currentIndex ? updatedAt : '',
    note: index < currentIndex ? `${item.label}已完成` : index === currentIndex ? `当前处于${item.label}` : '待推进',
  }))
}

function buildOpportunityProjects(lead: LeadItem): OpportunityProjectItem[] {
  if (lead.status !== 'project_established') {
    return []
  }

  return [
    {
      id: `op-project-${lead.id}-1`,
      name: `${lead.company || lead.name || `客户${lead.id}`}数字化项目`,
      status: '执行中',
      manager: lead.customerOwnerName || lead.owner || '待分配',
      updatedAt: lead.updatedAt,
    },
  ]
}

function buildOpportunityOrders(lead: LeadItem, expectedAmount: number): OpportunityOrderItem[] {
  if (lead.status !== 'project_established') {
    return []
  }

  return [
    {
      id: `op-order-${lead.id}-1`,
      name: `${lead.company || lead.name || `客户${lead.id}`}首期订单`,
      status: '待签约',
      amount: Math.round(expectedAmount * 0.6),
      updatedAt: lead.updatedAt,
    },
  ]
}

function getExpectedDealDate(lead: LeadItem) {
  const date = new Date(lead.updatedAt || lead.createdAt)
  date.setDate(date.getDate() + 21 + (lead.id % 14))
  return date.toISOString().slice(0, 10)
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-')
}

export function buildOpportunityFollowSummary(record: FollowRecord) {
  return {
    id: record.id,
    title: record.title,
    time: record.eventTime,
    description: record.summary || record.content || '暂无跟进摘要',
  }
}
