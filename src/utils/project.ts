import type {
  OpportunityItem,
  ProjectDocumentItem,
  ProjectItem,
  ProjectPaymentItem,
  ProjectRiskItem,
  ProjectStatus,
  ProjectTaskItem,
} from '@/types/app'
import { getOpportunitySolutionName } from '@/utils/opportunity'

export const projectStatusOptions: Array<{ value: ProjectStatus, label: string }> = [
  { value: 'initiating', label: '立项中' },
  { value: 'solution_design', label: '方案设计' },
  { value: 'implementing', label: '实施中' },
  { value: 'acceptance', label: '验收中' },
  { value: 'completed', label: '已完成' },
  { value: 'terminated', label: '已终止' },
]

export function getProjectStatusText(status: ProjectStatus) {
  return projectStatusOptions.find((item) => item.value === status)?.label ?? '立项中'
}

export function getProjectTaskStatusText(status: ProjectTaskItem['status']) {
  if (status === 'in_progress') return '进行中'
  if (status === 'completed') return '已完成'
  return '待开始'
}

export function getProjectRiskLevelText(level: ProjectRiskItem['level']) {
  if (level === 'high') return '高'
  if (level === 'medium') return '中'
  return '低'
}

export function getProjectRiskStatusText(status: ProjectRiskItem['status']) {
  return status === 'resolved' ? '已解决' : '处理中'
}

export function getProjectPaymentStatusText(status: ProjectPaymentItem['status']) {
  if (status === 'paid') return '已回款'
  if (status === 'overdue') return '逾期'
  return '待回款'
}

export function createProjectFromOpportunity(opportunity: OpportunityItem, ownerName: string) {
  const now = new Date().toISOString()
  const startDate = now.slice(0, 10)
  const endDate = shiftDate(startDate, 45)
  const projectId = `project-${opportunity.id}-${Date.now()}`

  const project: ProjectItem = {
    id: projectId,
    name: `${opportunity.customerName}${getOpportunitySolutionName(opportunity)}交付项目`,
    customerId: opportunity.customerId,
    customerName: opportunity.customerName,
    opportunityId: opportunity.id,
    opportunityName: opportunity.opportunityName,
    ownerName,
    status: 'initiating',
    startDate,
    endDate,
    description: `由商机“${opportunity.opportunityName}”转化而来，覆盖方案、实施、验收与回款全周期。`,
    createdAt: now,
    updatedAt: now,
    tasks: buildDefaultTasks(ownerName, startDate),
    documents: buildDefaultDocuments(ownerName, getOpportunitySolutionName(opportunity), now),
    risks: buildDefaultRisks(ownerName, startDate),
    payments: buildDefaultPayments(opportunity.expectedAmount, startDate),
  }

  return project
}

export function createManualProject(payload: {
  name: string
  customerId: number
  customerName: string
  opportunityId: string
  opportunityName: string
  ownerName: string
  status: ProjectStatus
  startDate: string
  endDate: string
}) {
  const now = new Date().toISOString()
  return {
    id: `project-manual-${payload.customerId}-${Date.now()}`,
    name: payload.name,
    customerId: payload.customerId,
    customerName: payload.customerName,
    opportunityId: payload.opportunityId,
    opportunityName: payload.opportunityName,
    ownerName: payload.ownerName,
    status: payload.status,
    startDate: payload.startDate,
    endDate: payload.endDate,
    description: '手动新增项目，支持后续继续补充任务、文档、风险与回款信息。',
    createdAt: now,
    updatedAt: now,
    tasks: buildDefaultTasks(payload.ownerName, payload.startDate),
    documents: [],
    risks: buildDefaultRisks(payload.ownerName, payload.startDate),
    payments: [],
  } satisfies ProjectItem
}

function buildDefaultTasks(ownerName: string, startDate: string): ProjectTaskItem[] {
  return [
    createTask('项目启动会', ownerName, shiftDate(startDate, 3), '完成项目启动与里程碑确认。'),
    createTask('方案设计评审', ownerName, shiftDate(startDate, 10), '完成方案设计并组织评审。'),
    createTask('实施交付', ownerName, shiftDate(startDate, 28), '推进实施与现场交付。'),
    createTask('验收准备', ownerName, shiftDate(startDate, 40), '整理验收材料并协调客户验收。'),
  ]
}

function createTask(name: string, ownerName: string, dueDate: string, description: string): ProjectTaskItem {
  return {
    id: `task-${slugify(name)}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    name,
    ownerName: ownerName || '待分配',
    dueDate,
    status: 'pending',
    description,
    updatedAt: new Date().toISOString(),
  }
}

function buildDefaultDocuments(ownerName: string, productName: string, uploadedAt: string): ProjectDocumentItem[] {
  return [
    {
      id: `doc-${slugify(productName)}-proposal`,
      name: `${productName}项目方案书`,
      category: '方案文档',
      latestVersion: 'V1.0',
      uploadedAt,
      uploadedBy: ownerName || '系统',
      versions: [
        {
          id: `doc-version-${Date.now()}`,
          version: 'V1.0',
          uploadedAt,
          uploadedBy: ownerName || '系统',
          remark: '项目初始化自动生成',
        },
      ],
    },
  ]
}

function buildDefaultRisks(ownerName: string, startDate: string): ProjectRiskItem[] {
  return [
    {
      id: `risk-${Date.now()}-resource`,
      title: '关键实施资源待确认',
      level: 'medium',
      status: 'open',
      ownerName: ownerName || '待分配',
      dueDate: shiftDate(startDate, 7),
      mitigationPlan: '尽快确认项目实施与客户对接人，避免影响后续实施排期。',
    },
  ]
}

function buildDefaultPayments(expectedAmount: number, startDate: string): ProjectPaymentItem[] {
  const advanceAmount = Math.round(expectedAmount * 0.4)
  return [
    {
      id: `payment-${Date.now()}-1`,
      phase: '首付款',
      amount: advanceAmount,
      dueDate: shiftDate(startDate, 12),
      status: 'pending',
      receivedAt: '',
    },
    {
      id: `payment-${Date.now()}-2`,
      phase: '尾款',
      amount: expectedAmount - advanceAmount,
      dueDate: shiftDate(startDate, 45),
      status: 'pending',
      receivedAt: '',
    },
  ]
}

function shiftDate(date: string, offsetDays: number) {
  const target = new Date(date)
  target.setDate(target.getDate() + offsetDays)
  return target.toISOString().slice(0, 10)
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-')
}
