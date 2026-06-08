import type { CustomerBelongStatus, FollowRecord, LeadItem } from '@/types/app'

export type CustomerStatus = 'potential' | 'intention' | 'cooperation' | 'lost'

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

export const customerStatusOptions: Array<{ value: CustomerStatus, label: string }> = [
  { value: 'potential', label: '潜在客户' },
  { value: 'intention', label: '意向客户' },
  { value: 'cooperation', label: '合作客户' },
  { value: 'lost', label: '流失客户' },
]

export const customerBelongStatusOptions: Array<{ value: CustomerBelongStatus, label: string }> = [
  { value: 'unassigned', label: '未分配' },
  { value: 'pending', label: '待审批' },
  { value: 'assigned', label: '已归属' },
]

export function getCustomerStatusText(status: CustomerStatus) {
  return customerStatusOptions.find((item) => item.value === status)?.label ?? '潜在客户'
}

export function getCustomerBelongStatusText(status: CustomerBelongStatus | undefined) {
  return customerBelongStatusOptions.find((item) => item.value === status)?.label ?? '未分配'
}

export function getCustomerSalesName(lead: LeadItem) {
  return lead.customerOwnerName || '未分配'
}

export function getCustomerVisibleFollowRecords(lead: LeadItem) {
  if (lead.customerImportedFollowRecordIds === undefined) {
    return lead.followRecords
  }

  const importedIdSet = new Set(lead.customerImportedFollowRecordIds)
  return lead.followRecords.filter((record) => importedIdSet.has(record.id))
}

export function mapLeadStatusToCustomerStatus(status: LeadItem['status']): CustomerStatus {
  const statusMap: Record<LeadItem['status'], CustomerStatus> = {
    wechat_added: 'potential',
    ready_to_contact: 'potential',
    following: 'intention',
    project_established: 'cooperation',
    closed: 'lost',
  }
  return statusMap[status]
}

export function mapCustomerStatusToLeadStatus(status: CustomerStatus): LeadItem['status'] {
  const statusMap: Record<CustomerStatus, LeadItem['status']> = {
    potential: 'ready_to_contact',
    intention: 'following',
    cooperation: 'project_established',
    lost: 'closed',
  }
  return statusMap[status]
}

export function buildCustomerOpportunities(lead: LeadItem): CustomerOpportunity[] {
  const baseName = lead.company || lead.name || `客户${lead.id}`
  const fallbackOwner = lead.customerOwnerName || lead.owner || '待分配'
  const status = mapLeadStatusToCustomerStatus(lead.status)

  const items: CustomerOpportunity[] = [
    {
      id: `biz-${lead.id}-1`,
      name: `${baseName}门店数字化升级`,
      stage: status === 'cooperation' ? '签约中' : status === 'lost' ? '已暂停' : '方案沟通',
      amount: status === 'cooperation' ? '28万元' : '12万元',
      owner: fallbackOwner,
      updatedAt: lead.updatedAt,
    },
  ]

  if (status !== 'lost') {
    items.push({
      id: `biz-${lead.id}-2`,
      name: `${baseName}私域获客优化`,
      stage: status === 'potential' ? '需求收集中' : '商务评估',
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
  if (mapLeadStatusToCustomerStatus(lead.status) !== 'cooperation') {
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
    description: `${lead.company || lead.name || '客户'}已进入客户池，由${lead.customerOwnerName || lead.owner || '系统'}负责跟进。`,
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
