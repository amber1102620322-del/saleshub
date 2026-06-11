import type { CustomerBelongStatus, FollowRecord, LeadItem } from '@/types/app'

export type CustomerOpportunity = {
  id: string
  name: string
  stage: string
  amount: string
  owner: string
  updatedAt: string
}

export type CustomerProject = {
  id: string
  name: string
  status: string
  manager: string
  progress: string
  updatedAt: string
}

export const customerBelongStatusOptions: Array<{ value: CustomerBelongStatus, label: string }> = [
  { value: 'unassigned', label: '未分配' },
  { value: 'pending', label: '待审批' },
  { value: 'assigned', label: '已归属' },
]

export function getCustomerBelongStatusText(status: CustomerBelongStatus | undefined) {
  return customerBelongStatusOptions.find((item) => item.value === status)?.label ?? '未分配'
}

export function getCustomerSalesName(lead: LeadItem) {
  return lead.customerOwnerName || '未设置'
}

export function getCustomerVisibleFollowRecords(lead: LeadItem) {
  if (lead.customerImportedFollowRecordIds === undefined) {
    return lead.followRecords
  }

  const importedIdSet = new Set(lead.customerImportedFollowRecordIds)
  return lead.followRecords.filter((record) => importedIdSet.has(record.id))
}

export function buildCustomerOpportunities(lead: LeadItem): CustomerOpportunity[] {
  const baseName = lead.company || lead.name || `客户${lead.id}`
  const fallbackOwner = lead.customerOwnerName || lead.owner || '待分配'
  const primaryStage = lead.isClosed
    ? '已暂停'
    : lead.followRecords.length >= 4
      ? '商务评估'
      : '需求确认'

  const items: CustomerOpportunity[] = [
    {
      id: `biz-${lead.id}-1`,
      name: `${baseName}门店数字化升级`,
      stage: primaryStage,
      amount: lead.followRecords.length >= 4 ? '28万元' : '12万元',
      owner: fallbackOwner,
      updatedAt: lead.updatedAt,
    },
  ]

  if (!lead.isClosed) {
    items.push({
      id: `biz-${lead.id}-2`,
      name: `${baseName}私域获客优化`,
      stage: lead.followRecords.length >= 2 ? '方案沟通' : '需求收集中',
      amount: '8万元',
      owner: fallbackOwner,
      updatedAt: lead.updatedAt,
    })
  }

  return items
}

export function getCustomerOpportunityCount(lead: LeadItem) {
  return buildCustomerOpportunities(lead).length
}

export function buildCustomerProjects(lead: LeadItem): CustomerProject[] {
  if (lead.isClosed || lead.followRecords.length < 3) {
    return []
  }

  return [
    {
      id: `project-${lead.id}-1`,
      name: `${lead.company || lead.name || `客户${lead.id}`}年度营销增长项目`,
      status: '执行中',
      manager: lead.customerOwnerName || lead.owner || '待分配',
      progress: '68%',
      updatedAt: lead.updatedAt,
    },
    {
      id: `project-${lead.id}-2`,
      name: `${lead.company || lead.name || `客户${lead.id}`}数据中台搭建`,
      status: '筹备中',
      manager: lead.customerOwnerName || lead.owner || '待分配',
      progress: '22%',
      updatedAt: lead.updatedAt,
    },
  ]
}

export function buildCooperationHistory(lead: LeadItem) {
  const records = [...getCustomerVisibleFollowRecords(lead)]
    .sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime())
    .slice(0, 6)
    .map((record) => ({
      id: record.id,
      title: record.title,
      time: record.eventTime,
      description: record.summary || record.content || '暂无摘要',
    }))

  const createdRecord = {
    id: `customer-created-${lead.id}`,
    title: '客户建档',
    time: lead.createdAt,
    description: `${lead.company || lead.name || '客户'}已完成建档，由${lead.customerOwnerName || lead.owner || '系统'}负责跟进。`,
  }

  return [createdRecord, ...records]
    .sort((left, right) => new Date(right.time).getTime() - new Date(left.time).getTime())
}

export function buildConversationEntries(lead: LeadItem) {
  return getCustomerVisibleFollowRecords(lead)
    .flatMap((record) => record.rawEntries)
    .sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime())
}

export function buildOpportunityFromRecord(lead: LeadItem, name: string, owner: string): CustomerOpportunity {
  return {
    id: `biz-${lead.id}-${Date.now()}`,
    name,
    stage: '需求确认',
    amount: '待评估',
    owner,
    updatedAt: new Date().toISOString(),
  }
}

export function buildCustomerFollowSummary(record: FollowRecord) {
  return {
    id: record.id,
    title: record.title,
    time: record.eventTime,
    description: record.summary || record.content || '暂无跟进摘要',
  }
}
