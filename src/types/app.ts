export type UserRole = '销售顾问' | '销售主管' | '超级管理员'

export type FollowStatus = 'wechat_added' | 'ready_to_contact' | 'following' | 'project_established' | 'closed'
export type LeadLevel = 'S' | 'A' | 'B' | 'C' | 'D'
export type LeadResearchStatus = 'idle' | 'researching' | 'completed' | 'failed'
export type LeadNurtureStatus = 'enabled' | 'disabled'
export type LeadClaimApplicationStatus = 'pending' | 'approved' | 'rejected'
export type LeadApplicationKind = 'claim' | 'abandon'
export type CustomerBelongStatus = 'unassigned' | 'pending' | 'assigned'
export type CustomerClaimApplicationStatus = 'pending' | 'approved' | 'rejected'
export type CustomerApplicationKind = 'claim' | 'transfer' | 'abandon'
export type OpportunityClaimApplicationStatus = 'pending' | 'approved' | 'rejected'
export type OpportunityApplicationKind = 'transfer' | 'close'
export type TargetedLeadFetchResultStatus = 'ready' | 'duplicate' | 'imported'
export type ToastType = 'success' | 'error' | 'warning'
export type SortField = 'name' | 'updatedAt'
export type SortOrder = 'asc' | 'desc'
export type QuickRangeKey = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'lastMonth'
export type FollowRecordSource = 'system' | 'manual'
export type FollowRecordType = 'text_sync' | 'voice_sync' | 'upload_chat' | 'note'

export interface CurrentUser {
  name: string
  role: UserRole
}

export interface CompanyResearchReport {
  generatedAt: string
  industrialCommercial: {
    companyName: string
    creditCode: string
    legalRepresentative: string
    registeredCapital: string
    establishedDate: string
    operatingStatus: string
    businessScope: string
    registeredAddress: string
  }
  operations: {
    companySize: string
    insuredCount: string
    tenderInfo: string
    patentInfo: string
    trademarkInfo: string
  }
  contact: {
    officialPhone: string
    email: string
    website: string
  }
  legal: {
    enforcementInfo: string
    dishonestyInfo: string
    penaltyInfo: string
  }
  business: {
    mainBusiness: string
    supplierInfo: string
  }
}

export interface LeadClaimApplicationItem {
  id: string
  kind: LeadApplicationKind
  leadIds: number[]
  applicantName: string
  status: LeadClaimApplicationStatus
  createdAt: string
  reviewedAt: string
  reviewerName: string
  assignedTo: string
}

export interface CustomerClaimApplicationItem {
  id: string
  kind: CustomerApplicationKind
  customerIds: number[]
  applicantName: string
  applicationReason: string
  status: CustomerClaimApplicationStatus
  createdAt: string
  reviewedAt: string
  reviewerName: string
  assignedTo: string
}

export interface OpportunityClaimApplicationItem {
  id: string
  kind: OpportunityApplicationKind
  opportunityIds: string[]
  applicantName: string
  applicationReason: string
  status: OpportunityClaimApplicationStatus
  createdAt: string
  reviewedAt: string
  reviewerName: string
  assignedTo: string
}

export interface LeadNurtureDailyReport {
  id: string
  date: string
  generatedAt: string
  summary: string
  content: string
  actionSuggestion: string
}

export interface TargetedLeadFetchParams {
  industry: string
  companySize: string
  region: string
  demandTags: string[]
  channels: string[]
}

export interface TargetedLeadFetchResultItem {
  id: string
  company: string
  name: string
  phone: string
  industry: string
  companySize: string
  region: string
  demandTags: string[]
  sourceChannel: string
  score: number
  summary: string
  status: TargetedLeadFetchResultStatus
}

export interface LeadItem {
  id: number
  name: string
  phone: string
  wechatId: string
  company: string
  owner: string
  customerOwnerName?: string
  customerBelongStatus?: CustomerBelongStatus
  customerPendingApplicantName?: string
  customerImportedFollowRecordIds?: string[]
  sharedUsers: string[]
  level?: LeadLevel
  status: FollowStatus
  createdAt: string
  updatedAt: string
  firstContactDate: string
  productType: string
  acquisitionChannel: string
  trafficPlatform: string
  acquisitionAccount: string
  industry: string
  scenario: string
  remark: string
  rawChatProgress: string
  dataSource: string
  aiSuggestion: string
  closeReason: string
  closedAt: string
  lastSyncedAt: string
  researchStatus: LeadResearchStatus
  researchRequestedAt: string
  researchCompletedAt: string
  researchReport: CompanyResearchReport | null
  nurtureStatus: LeadNurtureStatus
  nurtureStartedAt: string
  nurtureStoppedAt: string
  nurtureDailyReports: LeadNurtureDailyReport[]
  followRecords: FollowRecord[]
}

export interface FollowRecordRawEntry {
  id: string
  time: string
  speaker: string
  content: string
}

export interface FollowRecordAttachment {
  id: string
  name: string
  kind: 'image' | 'video' | 'file'
}

export interface FollowRecordHistoryItem {
  id: string
  changedAt: string
  operator: string
  description: string
}

export interface FollowRecord {
  id: string
  source: FollowRecordSource
  type: FollowRecordType
  title: string
  eventTime: string
  operator: string
  summary: string
  content: string
  rawEntries: FollowRecordRawEntry[]
  attachments: FollowRecordAttachment[]
  history: FollowRecordHistoryItem[]
}

export interface ToastItem {
  id: string
  type: ToastType
  message: string
  duration: number
}

export interface DateRangeValue {
  start: string
  end: string
}

export type OpportunityStage =
  | 'requirements_confirmation'
  | 'solution_planning'
  | 'quote_negotiation'
  | 'contract_signing'
  | 'delivery_acceptance'

export type OpportunityStatus = 'open' | 'closed'
export type OpportunityStageProgressStatus = 'completed' | 'current' | 'pending'

export interface OpportunityProductItem {
  id: string
  productName: string
  spec: string
  unitPrice: number
  quantity: number
  totalPrice: number
}

export interface OpportunityStageProgressItem {
  stage: OpportunityStage
  status: OpportunityStageProgressStatus
  completedAt: string
  note: string
}

export interface OpportunityProjectItem {
  id: string
  name: string
  status: string
  manager: string
  updatedAt: string
}

export interface OpportunityOrderItem {
  id: string
  name: string
  status: string
  amount: number
  updatedAt: string
}

export interface OpportunityItem {
  id: string
  customerId: number
  customerName: string
  opportunityName: string
  ownerName: string
  pendingOwnerName?: string
  solutionId?: string
  solutionName?: string
  productName: string
  stage: OpportunityStage
  expectedAmount: number
  expectedDealDate: string
  status: OpportunityStatus
  closeReason: string
  createdAt: string
  updatedAt: string
  products: OpportunityProductItem[]
  stageProgress: OpportunityStageProgressItem[]
  followRecords: FollowRecord[]
  relatedProjects: OpportunityProjectItem[]
  orderInfos: OpportunityOrderItem[]
}

export type ProjectStatus =
  | 'initiating'
  | 'solution_design'
  | 'implementing'
  | 'acceptance'
  | 'completed'
  | 'terminated'

export type ProjectTaskStatus = 'pending' | 'in_progress' | 'completed'
export type ProjectRiskLevel = 'high' | 'medium' | 'low'
export type ProjectRiskStatus = 'open' | 'resolved'
export type ProjectPaymentStatus = 'pending' | 'paid' | 'overdue'

export interface ProjectTaskItem {
  id: string
  name: string
  ownerName: string
  dueDate: string
  status: ProjectTaskStatus
  description: string
  updatedAt: string
}

export interface ProjectDocumentVersionItem {
  id: string
  version: string
  uploadedAt: string
  uploadedBy: string
  remark: string
}

export interface ProjectDocumentItem {
  id: string
  name: string
  category: string
  latestVersion: string
  uploadedAt: string
  uploadedBy: string
  versions: ProjectDocumentVersionItem[]
}

export interface ProjectRiskItem {
  id: string
  title: string
  level: ProjectRiskLevel
  status: ProjectRiskStatus
  ownerName: string
  dueDate: string
  mitigationPlan: string
}

export interface ProjectPaymentItem {
  id: string
  phase: string
  amount: number
  dueDate: string
  status: ProjectPaymentStatus
  receivedAt: string
}

export interface ProjectItem {
  id: string
  name: string
  customerId: number
  customerName: string
  opportunityId: string
  opportunityName: string
  ownerName: string
  status: ProjectStatus
  startDate: string
  endDate: string
  description: string
  createdAt: string
  updatedAt: string
  tasks: ProjectTaskItem[]
  documents: ProjectDocumentItem[]
  risks: ProjectRiskItem[]
  payments: ProjectPaymentItem[]
}
