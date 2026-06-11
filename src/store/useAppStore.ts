import { create } from 'zustand'
import type {
  CustomerClaimApplicationItem,
  CurrentUser,
  LeadApplicationKind,
  LeadClaimApplicationItem,
  LeadItem,
  OpportunityApplicationKind,
  OpportunityClaimApplicationItem,
  OpportunityItem,
  ProjectDocumentVersionItem,
  ProjectItem,
  ProjectStatus,
  ProjectTaskStatus,
  TargetedLeadFetchResultItem,
  ToastItem,
  ToastType,
  UserRole,
} from '@/types/app'
import { SERVER_NOW } from '@/utils/date'
import { buildMockNurtureDailyReport, buildMockResearchReport, createMockLeads } from '@/utils/mock'
import { createManualOpportunityFromCustomerLead, createStageProgressFromStage, reconcileOpportunities } from '@/utils/opportunity'
import { createManualProject, createProjectFromOpportunity, getProjectStatusText } from '@/utils/project'

const LOGIN_KEY = 'ai-marketing-user'
const LEADS_KEY = 'ai-marketing-leads'
const LEAD_APPLICATIONS_KEY = 'ai-marketing-lead-applications'
const CUSTOMER_LEAD_IDS_KEY = 'ai-marketing-customer-lead-ids'
const CUSTOMER_APPLICATIONS_KEY = 'ai-marketing-customer-applications'
const OPPORTUNITIES_KEY = 'ai-marketing-opportunities'
const OPPORTUNITY_APPLICATIONS_KEY = 'ai-marketing-opportunity-applications'
const PROJECTS_KEY = 'ai-marketing-projects'
const DIRECTOR_VIEW_KEY = 'ai-marketing-director-view'
const RESEARCH_DURATION_MS = 4000
const TOAST_DURATION_MS: Record<ToastType, number> = {
  success: 2000,
  warning: 3000,
  error: 4000,
}

interface AppState {
  currentUser: CurrentUser | null
  isLoggedIn: boolean
  leads: LeadItem[]
  customerLeadIds: number[]
  leadApplications: LeadClaimApplicationItem[]
  customerApplications: CustomerClaimApplicationItem[]
  opportunities: OpportunityItem[]
  opportunityApplications: OpportunityClaimApplicationItem[]
  projects: ProjectItem[]
  isDirectorTestView: boolean
  toasts: ToastItem[]
  login: (name: string, role: UserRole) => void
  logout: () => void
  createLead: (payload: Omit<LeadItem, 'id' | 'createdAt' | 'updatedAt'>) => void
  updateLead: (id: number, payload: Omit<LeadItem, 'id' | 'createdAt' | 'updatedAt'>) => void
  patchLead: (id: number, patch: Partial<Omit<LeadItem, 'id' | 'createdAt' | 'updatedAt'>>) => void
  deleteLead: (id: number) => void
  startLeadResearch: (ids: number[]) => { startedCount: number, skippedCount: number }
  toggleLeadNurturing: (ids: number[], enabled: boolean) => { updatedCount: number, generatedCount: number }
  generateLeadNurtureReport: (id: number) => { generated: boolean }
  flushLeadResearch: () => void
  toggleDirectorTestView: () => void
  submitLeadClaimApplications: (leadIds: number[], applicantName: string) => { claimedCount: number, skippedCount: number }
  submitLeadAbandonApplications: (leadIds: number[], applicantName: string) => { createdCount: number }
  approveLeadClaimApplication: (applicationId: string, reviewerName: string) => void
  rejectLeadClaimApplication: (applicationId: string, reviewerName: string) => void
  assignPublicLeads: (leadIds: number[], assigneeName: string, operatorName: string) => void
  importTargetedLeadsToPublic: (items: TargetedLeadFetchResultItem[]) => { importedCount: number, skippedCount: number }
  syncLeadsToCustomers: (leadIds: number[], assigneeName: string, followRecordSelections?: Record<number, string[]>) => { syncedCount: number, skippedCount: number }
  submitCustomerClaimApplications: (customerIds: number[], applicantName: string, applicationReason: string) => { createdCount: number }
  submitCustomerTransferApplications: (customerIds: number[], applicantName: string, assigneeName: string, applicationReason: string) => { createdCount: number }
  submitCustomerAbandonApplications: (customerIds: number[], applicantName: string, applicationReason: string) => { createdCount: number }
  approveCustomerClaimApplication: (applicationId: string, reviewerName: string) => void
  rejectCustomerClaimApplication: (applicationId: string, reviewerName: string) => void
  assignCustomers: (customerIds: number[], assigneeName: string, operatorName: string) => void
  returnCustomersToLeads: (customerIds: number[], operatorName: string) => { returnedCount: number }
  createOpportunity: (payload: {
    customerId: number
    opportunityName: string
    solutionId: string
    solutionName: string
    ownerName: string
    applicantName: string
    businessProgress: string
    selectedFollowRecordIds: string[]
    stage: OpportunityItem['stage']
    unitPrice?: number
    quantity?: number
    totalPrice?: number
    expectedDealDate: string
  }) => { created: boolean, reason?: 'customer_not_found' | 'duplicate', applicationCreated: boolean }
  submitOpportunityTransferApplications: (opportunityIds: string[], applicantName: string, assigneeName: string, applicationReason: string) => { createdCount: number }
  submitOpportunityCloseApplications: (opportunityIds: string[], applicantName: string, applicationReason: string) => { createdCount: number }
  approveOpportunityClaimApplication: (applicationId: string, reviewerName: string) => void
  rejectOpportunityClaimApplication: (applicationId: string, reviewerName: string) => void
  updateOpportunity: (id: string, payload: Omit<OpportunityItem, 'id' | 'createdAt' | 'updatedAt'>) => void
  patchOpportunity: (id: string, patch: Partial<Omit<OpportunityItem, 'id' | 'createdAt' | 'updatedAt'>>) => void
  assignOpportunities: (opportunityIds: string[], assigneeName: string) => { assignedCount: number }
  closeOpportunity: (opportunityId: string, reason: string) => { closed: boolean }
  convertOpportunityToProject: (opportunityId: string, operatorName: string) => { converted: boolean }
  createProject: (payload: {
    name: string
    opportunityId: string
    ownerName: string
    status: ProjectStatus
    startDate: string
    endDate: string
  }) => { created: boolean, reason?: 'opportunity_not_found' | 'duplicate' }
  patchProject: (projectId: string, patch: Partial<Omit<ProjectItem, 'id' | 'createdAt' | 'tasks' | 'documents' | 'risks' | 'payments'>>) => void
  createProjectTask: (projectId: string, payload: {
    name: string
    ownerName: string
    dueDate: string
    description: string
  }) => { created: boolean }
  updateProjectTaskStatus: (projectId: string, taskId: string, status: ProjectTaskStatus) => { updated: boolean }
  addProjectDocumentVersion: (projectId: string, payload: {
    name: string
    category: string
    uploadedBy: string
    remark: string
  }) => { created: boolean }
  pushToast: (type: ToastType, message: string, duration?: number) => void
  dismissToast: (id: string) => void
}

function readStoredUser(): CurrentUser | null {
  try {
    const raw = localStorage.getItem(LOGIN_KEY)
    return raw ? JSON.parse(raw) as CurrentUser : null
  } catch {
    return null
  }
}

function persistUser(user: CurrentUser | null) {
  if (!user) {
    localStorage.removeItem(LOGIN_KEY)
    return
  }

  localStorage.setItem(LOGIN_KEY, JSON.stringify(user))
}

function persistLeads(leads: LeadItem[]) {
  localStorage.setItem(LEADS_KEY, JSON.stringify(leads))
}

function persistCustomerLeadIds(ids: number[]) {
  localStorage.setItem(CUSTOMER_LEAD_IDS_KEY, JSON.stringify(ids))
}

function readDirectorView() {
  try {
    return localStorage.getItem(DIRECTOR_VIEW_KEY) === '1'
  } catch {
    return false
  }
}

function persistDirectorView(enabled: boolean) {
  localStorage.setItem(DIRECTOR_VIEW_KEY, enabled ? '1' : '0')
}

function readStoredLeadApplications(): LeadClaimApplicationItem[] {
  try {
    const raw = localStorage.getItem(LEAD_APPLICATIONS_KEY)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw) as Array<LeadClaimApplicationItem | Omit<LeadClaimApplicationItem, 'kind'>>
    const normalized = parsed.map((item) => ({
      kind: 'kind' in item ? item.kind : 'claim',
      ...item,
    })).filter((item) => item.kind === 'abandon')
    if (normalized.length !== parsed.length) {
      persistLeadApplications(normalized)
    }
    return normalized
  } catch {
    return []
  }
}

function persistLeadApplications(applications: LeadClaimApplicationItem[]) {
  localStorage.setItem(LEAD_APPLICATIONS_KEY, JSON.stringify(applications))
}

function readStoredCustomerApplications(): CustomerClaimApplicationItem[] {
  try {
    const raw = localStorage.getItem(CUSTOMER_APPLICATIONS_KEY)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw) as Array<CustomerClaimApplicationItem | Omit<CustomerClaimApplicationItem, 'kind'>>
    return parsed.map((item) => ({
      kind: 'kind' in item ? item.kind : 'claim',
      ...item,
    }))
  } catch {
    return []
  }
}

function persistCustomerApplications(applications: CustomerClaimApplicationItem[]) {
  localStorage.setItem(CUSTOMER_APPLICATIONS_KEY, JSON.stringify(applications))
}

function persistOpportunities(opportunities: OpportunityItem[]) {
  localStorage.setItem(OPPORTUNITIES_KEY, JSON.stringify(opportunities))
}

function readStoredOpportunityApplications(): OpportunityClaimApplicationItem[] {
  try {
    const raw = localStorage.getItem(OPPORTUNITY_APPLICATIONS_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as Array<OpportunityClaimApplicationItem | Omit<OpportunityClaimApplicationItem, 'kind'>>
    const normalized = parsed.map((item) => ({
      kind: 'kind' in item ? item.kind : 'transfer',
      ...item,
    }))
    if (normalized.length !== parsed.length) {
      persistOpportunityApplications(normalized)
    }
    return normalized
  } catch {
    return []
  }
}

function persistOpportunityApplications(applications: OpportunityClaimApplicationItem[]) {
  localStorage.setItem(OPPORTUNITY_APPLICATIONS_KEY, JSON.stringify(applications))
}

function persistProjects(projects: ProjectItem[]) {
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects))
}

function readStoredCustomerLeadIds(leads: LeadItem[]) {
  try {
    const raw = localStorage.getItem(CUSTOMER_LEAD_IDS_KEY)
    const defaultIds = leads
      .filter((item) => item.customerBelongStatus === 'assigned' || !!item.customerOwnerName)
      .map((item) => item.id)
    if (!raw) {
      persistCustomerLeadIds(defaultIds)
      return defaultIds
    }

    const parsed = JSON.parse(raw) as number[]
    const validIds = parsed.filter((id) => leads.some((item) => item.id === id))
    const nextIds = Array.from(new Set([...validIds, ...defaultIds]))
    persistCustomerLeadIds(nextIds)
    return nextIds
  } catch {
    const defaultIds = leads
      .filter((item) => item.customerBelongStatus === 'assigned' || !!item.customerOwnerName)
      .map((item) => item.id)
    persistCustomerLeadIds(defaultIds)
    return defaultIds
  }
}

function readStoredOpportunities(leads: LeadItem[], customerLeadIds: number[]) {
  try {
    const raw = localStorage.getItem(OPPORTUNITIES_KEY)
    if (!raw) {
      const bootstrapped = reconcileOpportunities([], leads, customerLeadIds)
      persistOpportunities(bootstrapped)
      return bootstrapped
    }

    const parsed = (JSON.parse(raw) as OpportunityItem[]).map((item) => ({
      ...item,
      solutionName: item.solutionName || item.productName,
      productName: item.solutionName || item.productName,
      businessProgress: item.businessProgress || '',
    }))
    const reconciled = reconcileOpportunities(parsed, leads, customerLeadIds)
    persistOpportunities(reconciled)
    return reconciled
  } catch {
    const bootstrapped = reconcileOpportunities([], leads, customerLeadIds)
    persistOpportunities(bootstrapped)
    return bootstrapped
  }
}

function readStoredProjects(opportunities: OpportunityItem[]) {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY)
    if (!raw) {
      const bootstrapped = reconcileProjects([], opportunities)
      persistProjects(bootstrapped)
      return bootstrapped
    }

    const parsed = JSON.parse(raw) as ProjectItem[]
    const reconciled = reconcileProjects(parsed, opportunities)
    persistProjects(reconciled)
    return reconciled
  } catch {
    const bootstrapped = reconcileProjects([], opportunities)
    persistProjects(bootstrapped)
    return bootstrapped
  }
}

function getServerNow() {
  return new Date(SERVER_NOW).toISOString()
}

function hydrateLead(item: LeadItem): LeadItem {
  const customerOwnerName = item.customerOwnerName ?? ''
  const customerBelongStatus = item.customerBelongStatus ?? (customerOwnerName ? 'assigned' : undefined)
  const customerPendingApplicantName = item.customerPendingApplicantName ?? ''

  if (
    item.customerOwnerName === customerOwnerName
    && item.customerBelongStatus === customerBelongStatus
    && item.customerPendingApplicantName === customerPendingApplicantName
    && item.wechatId !== undefined
    && item.researchStatus !== undefined
    && item.researchRequestedAt !== undefined
    && item.researchCompletedAt !== undefined
    && item.researchReport !== undefined
    && item.nurtureStatus !== undefined
    && item.nurtureStartedAt !== undefined
    && item.nurtureStoppedAt !== undefined
    && item.nurtureDailyReports !== undefined
  ) {
    return item
  }

  return {
    ...item,
    customerOwnerName,
    customerBelongStatus,
    customerPendingApplicantName,
    isClosed: item.isClosed ?? !!item.closedAt,
    wechatId: item.wechatId ?? '',
    researchStatus: item.researchStatus ?? 'idle',
    researchRequestedAt: item.researchRequestedAt ?? '',
    researchCompletedAt: item.researchCompletedAt ?? '',
    researchReport: item.researchReport ?? null,
    nurtureStatus: item.nurtureStatus ?? 'disabled',
    nurtureStartedAt: item.nurtureStartedAt ?? '',
    nurtureStoppedAt: item.nurtureStoppedAt ?? '',
    nurtureDailyReports: item.nurtureDailyReports ?? [],
  }
}

function completeLeadResearchIfReady(lead: LeadItem): LeadItem {
  if (lead.researchStatus !== 'researching' || !lead.researchRequestedAt) {
    return lead
  }

  const now = new Date().getTime()
  const requestedAt = new Date(lead.researchRequestedAt).getTime()
  if (Number.isNaN(requestedAt) || now - requestedAt < RESEARCH_DURATION_MS) {
    return lead
  }

  const completedAt = new Date().toISOString()
  return {
    ...lead,
    researchStatus: 'completed',
    researchCompletedAt: completedAt,
    researchReport: buildMockResearchReport(lead, completedAt),
  } satisfies LeadItem
}

function reconcileLeads(leads: LeadItem[]): LeadItem[] {
  let changed = false
  const nextLeads = leads.map((item) => {
    const reconciled = completeLeadResearchIfReady(hydrateLead(item))
    if (reconciled !== item) {
      changed = true
    }
    return reconciled
  })

  return changed ? nextLeads : leads
}

function readStoredLeads() {
  try {
    const raw = localStorage.getItem(LEADS_KEY)
    if (!raw) {
      const mockLeads = reconcileLeads(createMockLeads())
      persistLeads(mockLeads)
      return mockLeads
    }

    const parsed = JSON.parse(raw) as LeadItem[]
    const mockLeads = createMockLeads()
    const existingIds = new Set(parsed.map((item) => item.id))
    const merged = [
      ...mockLeads.filter((item) => !existingIds.has(item.id)),
      ...parsed,
    ]
    const mockById = new Map(mockLeads.map((item) => [item.id, item]))
    const mergedWithMockRecords = merged.map((item) => {
      const mock = mockById.get(item.id)
      if (!mock) {
        return item
      }

      const existingRecordIds = new Set((item.followRecords || []).map((record) => record.id))
      const extraRecords = (mock.followRecords || []).filter((record) => !existingRecordIds.has(record.id))
      if (extraRecords.length === 0) {
        return item
      }

      return {
        ...item,
        followRecords: [...extraRecords, ...(item.followRecords || [])],
      }
    })
    const reconciled = reconcileLeads(mergedWithMockRecords)
    persistLeads(reconciled)
    return reconciled
  } catch {
    const mockLeads = reconcileLeads(createMockLeads())
    persistLeads(mockLeads)
    return mockLeads
  }
}

function normalizeLeadPayload(payload: Omit<LeadItem, 'id' | 'createdAt' | 'updatedAt'>) {
  const closedAt = payload.isClosed ? (payload.closedAt || getServerNow()) : ''
  return {
    ...payload,
    closeReason: payload.isClosed ? payload.closeReason : '',
    closedAt,
  }
}

function getNextLeadId(leads: LeadItem[]) {
  return leads.length === 0 ? 1 : Math.max(...leads.map((item) => item.id)) + 1
}

function getLeadIdentityKey(item: Pick<LeadItem, 'phone' | 'company'>) {
  const phone = item.phone.trim()
  if (phone) {
    return `phone:${phone}`
  }

  const company = item.company.trim().toLowerCase()
  return company ? `company:${company}` : ''
}

function getTargetedLeadIdentityKey(item: Pick<TargetedLeadFetchResultItem, 'phone' | 'company'>) {
  const phone = item.phone.trim()
  if (phone) {
    return `phone:${phone}`
  }

  const company = item.company.trim().toLowerCase()
  return company ? `company:${company}` : ''
}

function createLeadApplication(
  kind: LeadApplicationKind,
  leadId: number,
  applicantName: string,
  now: string,
) {
  return {
    id: `lead-apply-${kind}-${leadId}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    kind,
    leadIds: [leadId],
    applicantName,
    status: 'pending',
    createdAt: now,
    reviewedAt: '',
    reviewerName: '',
    assignedTo: '',
  } satisfies LeadClaimApplicationItem
}

function createCustomerApplication(
  kind: CustomerClaimApplicationItem['kind'],
  customerId: number,
  applicantName: string,
  assigneeName: string,
  applicationReason: string,
  now: string,
) {
  return {
    id: `customer-${kind}-${customerId}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    kind,
    customerIds: [customerId],
    applicantName,
    applicationReason,
    status: 'pending',
    createdAt: now,
    reviewedAt: '',
    reviewerName: '',
    assignedTo: assigneeName,
  } satisfies CustomerClaimApplicationItem
}

function createOpportunityApplication(
  kind: OpportunityApplicationKind,
  opportunityId: string,
  applicantName: string,
  assigneeName: string,
  applicationReason: string,
  now: string,
) {
  return {
    id: `opportunity-${kind}-${opportunityId}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    kind,
    opportunityIds: [opportunityId],
    applicantName,
    applicationReason,
    status: 'pending',
    createdAt: now,
    reviewedAt: '',
    reviewerName: '',
    assignedTo: assigneeName,
  } satisfies OpportunityClaimApplicationItem
}

function reconcileProjects(projects: ProjectItem[], opportunities: OpportunityItem[]) {
  const projectMap = new Map(projects.map((item) => [item.id, item]))
  const next = [...projects]

  opportunities.forEach((opportunity) => {
    opportunity.relatedProjects.forEach((relatedProject) => {
      if (projectMap.has(relatedProject.id)) {
        return
      }

      const generated = createProjectFromOpportunity(opportunity, relatedProject.manager || opportunity.ownerName || '待分配')
      const syncedProject: ProjectItem = {
        ...generated,
        id: relatedProject.id,
        name: relatedProject.name,
        ownerName: relatedProject.manager || generated.ownerName,
        status: 'implementing',
        updatedAt: relatedProject.updatedAt || generated.updatedAt,
      }
      next.push(syncedProject)
      projectMap.set(syncedProject.id, syncedProject)
    })
  })

  return next.sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
}

function syncOpportunityProjectSummaries(opportunities: OpportunityItem[], projects: ProjectItem[]) {
  const projectMap = new Map(projects.map((item) => [item.id, item]))
  return opportunities.map((opportunity) => ({
    ...opportunity,
    relatedProjects: opportunity.relatedProjects
      .map((item) => {
        const project = projectMap.get(item.id)
        if (!project) {
          return item
        }

        return {
          ...item,
          name: project.name,
          status: getProjectStatusText(project.status),
          manager: project.ownerName,
          updatedAt: project.updatedAt,
        }
      })
      .filter((item) => projectMap.has(item.id)),
  }))
}

export const useAppStore = create<AppState>((set) => {
  const storedUser = readStoredUser()
  const storedLeads = readStoredLeads()
  const storedCustomerLeadIds = readStoredCustomerLeadIds(storedLeads)
  const storedLeadApplications = readStoredLeadApplications()
  const storedCustomerApplications = readStoredCustomerApplications()
  const storedOpportunities = readStoredOpportunities(storedLeads, storedCustomerLeadIds)
  const storedOpportunityApplications = readStoredOpportunityApplications()
  const storedProjects = readStoredProjects(storedOpportunities)
  const storedDirectorView = readDirectorView()

  return {
    currentUser: storedUser,
    isLoggedIn: Boolean(storedUser),
    leads: storedLeads,
    customerLeadIds: storedCustomerLeadIds,
    leadApplications: storedLeadApplications,
    customerApplications: storedCustomerApplications,
    opportunities: storedOpportunities,
    opportunityApplications: storedOpportunityApplications,
    projects: storedProjects,
    isDirectorTestView: storedDirectorView,
    toasts: [],
    login: (name, role) => {
      const user = { name, role }
      persistUser(user)
      set({ currentUser: user, isLoggedIn: true })
    },
    logout: () => {
      persistUser(null)
      persistDirectorView(false)
      set({ currentUser: null, isLoggedIn: false })
    },
    createLead: (payload) => set((state) => {
      const leads = [
        {
          id: getNextLeadId(state.leads),
          createdAt: getServerNow(),
          updatedAt: getServerNow(),
          ...normalizeLeadPayload(payload),
        },
        ...state.leads,
      ]
      persistLeads(leads)
      return { leads, opportunities: state.opportunities }
    }),
    updateLead: (id, payload) => set((state) => {
      const leads = state.leads.map((item) => item.id === id ? { ...item, ...normalizeLeadPayload(payload), updatedAt: getServerNow() } : item)
      const opportunities = reconcileOpportunities(state.opportunities, leads, state.customerLeadIds)
      persistLeads(leads)
      persistOpportunities(opportunities)
      return { leads, opportunities }
    }),
    patchLead: (id, patch) => set((state) => {
      const leads = state.leads.map((item) => {
        if (item.id !== id) {
          return item
        }
        const next = { ...item, ...patch }
        return {
          ...next,
          isClosed: next.isClosed ?? !!next.closedAt,
          closeReason: next.isClosed ? next.closeReason : '',
          closedAt: next.isClosed ? (next.closedAt || getServerNow()) : '',
          updatedAt: getServerNow(),
        }
      })
      const opportunities = reconcileOpportunities(state.opportunities, leads, state.customerLeadIds)
      persistLeads(leads)
      persistOpportunities(opportunities)
      return { leads, opportunities }
    }),
    deleteLead: (id) => set((state) => {
      const leads = state.leads.filter((item) => item.id !== id)
      const customerLeadIds = state.customerLeadIds.filter((item) => item !== id)
      const leadApplications = state.leadApplications.filter((item) => !item.leadIds.includes(id))
      const customerApplications = state.customerApplications.filter((item) => !item.customerIds.includes(id))
      const opportunities = state.opportunities.filter((item) => item.customerId !== id)
      const projects = state.projects.filter((item) => item.customerId !== id)
      persistLeads(leads)
      persistCustomerLeadIds(customerLeadIds)
      persistLeadApplications(leadApplications)
      persistCustomerApplications(customerApplications)
      persistOpportunities(opportunities)
      persistProjects(projects)
      return { leads, customerLeadIds, leadApplications, customerApplications, opportunities, projects }
    }),
    startLeadResearch: (ids) => {
      let startedCount = 0
      let skippedCount = 0

      set((state) => {
        const requestedAt = new Date().toISOString()
        const leads: LeadItem[] = state.leads.map((item) => {
          if (!ids.includes(item.id)) {
            return item
          }

          if (item.researchStatus === 'researching') {
            skippedCount += 1
            return item
          }

          startedCount += 1
          return {
            ...item,
            researchStatus: 'researching',
            researchRequestedAt: requestedAt,
            researchCompletedAt: '',
            researchReport: null,
            updatedAt: requestedAt,
          } satisfies LeadItem
        })
        persistLeads(leads)
        return { leads }
      })

      return { startedCount, skippedCount }
    },
    toggleLeadNurturing: (ids, enabled) => {
      let updatedCount = 0

      set((state) => {
        const now = new Date().toISOString()
        const leads: LeadItem[] = state.leads.map((item) => {
          if (!ids.includes(item.id)) {
            return item
          }

          if (enabled) {
            if (item.nurtureStatus === 'enabled') {
              return item
            }

            updatedCount += 1
            return {
              ...item,
              nurtureStatus: 'enabled',
              nurtureStartedAt: item.nurtureStartedAt || now,
              nurtureStoppedAt: '',
              updatedAt: now,
            } satisfies LeadItem
          }

          if (item.nurtureStatus === 'disabled') {
            return item
          }

          updatedCount += 1
          return {
            ...item,
            nurtureStatus: 'disabled',
            nurtureStoppedAt: now,
            updatedAt: now,
          } satisfies LeadItem
        })

        if (updatedCount === 0) {
          return state
        }

        persistLeads(leads)
        return { leads }
      })

      return { updatedCount, generatedCount: 0 }
    },
    generateLeadNurtureReport: (id) => {
      let generated = false

      set((state) => {
        const now = new Date().toISOString()
        const today = now.slice(0, 10)
        const leads: LeadItem[] = state.leads.map((item) => {
          if (item.id !== id || item.nurtureStatus !== 'enabled') {
            return item
          }

          generated = true
          const todayReport = buildMockNurtureDailyReport(item, now)
          const nextReports = [
            todayReport,
            ...item.nurtureDailyReports.filter((report) => report.date !== today),
          ]

          return {
            ...item,
            nurtureDailyReports: nextReports,
            updatedAt: now,
          } satisfies LeadItem
        })

        if (!generated) {
          return state
        }

        persistLeads(leads)
        return { leads }
      })

      return { generated }
    },
    flushLeadResearch: () => set((state) => {
      const leads = reconcileLeads(state.leads)
      if (leads === state.leads) {
        return state
      }
      persistLeads(leads)
      return { leads }
    }),
    toggleDirectorTestView: () => set((state) => {
      const next = !state.isDirectorTestView
      persistDirectorView(next)
      return { isDirectorTestView: next }
    }),
    submitLeadClaimApplications: (leadIds, applicantName) => {
      let claimedCount = 0
      let skippedCount = 0
      set((state) => {
        const now = new Date().toISOString()
        const leads: LeadItem[] = state.leads.map((lead) => {
          if (!leadIds.includes(lead.id)) {
            return lead
          }

          if (lead.owner && lead.owner !== applicantName) {
            skippedCount += 1
            return lead
          }

          if (lead.owner === applicantName) {
            skippedCount += 1
            return lead
          }

          claimedCount += 1
          return {
            ...lead,
            owner: applicantName,
            updatedAt: now,
          } satisfies LeadItem
        })
        persistLeads(leads)
        return { leads }
      })
      return { claimedCount, skippedCount }
    },
    submitLeadAbandonApplications: (leadIds, applicantName) => {
      let createdCount = 0
      set((state) => {
        const now = new Date().toISOString()
        const nextApplications = [...state.leadApplications]
        leadIds.forEach((leadId) => {
          const duplicated = state.leadApplications.some((item) => item.kind === 'abandon' && item.status === 'pending' && item.leadIds.includes(leadId))
          if (duplicated) {
            return
          }
          createdCount += 1
          nextApplications.unshift(createLeadApplication('abandon', leadId, applicantName, now))
        })
        persistLeadApplications(nextApplications)
        return { leadApplications: nextApplications }
      })
      return { createdCount }
    },
    approveLeadClaimApplication: (applicationId, reviewerName) => set((state) => {
      const target = state.leadApplications.find((item) => item.id === applicationId)
      if (!target) {
        return state
      }

      const reviewedAt = new Date().toISOString()
      const leadApplications: LeadClaimApplicationItem[] = state.leadApplications.map((item) => item.id === applicationId ? ({
        ...item,
        status: 'approved',
        reviewedAt,
        reviewerName,
        assignedTo: item.kind === 'claim' ? item.applicantName : '',
      } satisfies LeadClaimApplicationItem) : item)
      const leads: LeadItem[] = state.leads.map((lead) => {
        if (!target.leadIds.includes(lead.id)) {
          return lead
        }

        if (target.kind === 'abandon') {
          return {
            ...lead,
            owner: '',
            updatedAt: reviewedAt,
          } satisfies LeadItem
        }

        return {
          ...lead,
          owner: target.applicantName,
          updatedAt: reviewedAt,
        } satisfies LeadItem
      })
      persistLeadApplications(leadApplications)
      persistLeads(leads)
      return { leadApplications, leads }
    }),
    rejectLeadClaimApplication: (applicationId, reviewerName) => set((state) => {
      const reviewedAt = new Date().toISOString()
      const leadApplications: LeadClaimApplicationItem[] = state.leadApplications.map((item) => item.id === applicationId ? ({
        ...item,
        status: 'rejected',
        reviewedAt,
        reviewerName,
      } satisfies LeadClaimApplicationItem) : item)
      persistLeadApplications(leadApplications)
      return { leadApplications }
    }),
    assignPublicLeads: (leadIds, assigneeName, _operatorName) => set((state) => {
      const now = new Date().toISOString()
      const leads = state.leads.map((lead) => {
        if (!leadIds.includes(lead.id) || lead.owner) {
          return lead
        }

        return {
          ...lead,
          owner: assigneeName,
          updatedAt: now,
        } satisfies LeadItem
      })
      persistLeads(leads)
      return { leads }
    }),
    importTargetedLeadsToPublic: (items) => {
      let importedCount = 0
      let skippedCount = 0

      set((state) => {
        const now = getServerNow()
        const existingKeys = new Set(state.leads.map((item) => getLeadIdentityKey(item)).filter(Boolean))
        const nextLeads = [...state.leads]
        let nextId = getNextLeadId(state.leads)

        items.forEach((item) => {
          const key = getTargetedLeadIdentityKey(item)
          if (!key || existingKeys.has(key)) {
            skippedCount += 1
            return
          }

          existingKeys.add(key)
          nextLeads.unshift({
            id: nextId++,
            name: item.name,
            phone: item.phone,
            wechatId: '',
            company: item.company,
            owner: '',
            isClosed: false,
            createdAt: now,
            updatedAt: now,
            firstContactDate: '',
            productType: '',
            acquisitionChannel: item.sourceChannel,
            trafficPlatform: '',
            acquisitionAccount: '',
            industry: item.industry,
            scenario: `定向获取画像：${item.demandTags.join('、')}`,
            remark: `系统通过${item.sourceChannel}完成线索定向获取并去重清洗后入库。`,
            rawChatProgress: '',
            dataSource: '活动导入',
            aiSuggestion: `建议围绕${item.demandTags[0] || '目标场景'}切入首轮沟通，并优先确认决策链路与预算信息。`,
            closeReason: '',
            closedAt: '',
            lastSyncedAt: now,
            researchStatus: 'idle',
            researchRequestedAt: '',
            researchCompletedAt: '',
            researchReport: null,
            nurtureStatus: 'disabled',
            nurtureStartedAt: '',
            nurtureStoppedAt: '',
            nurtureDailyReports: [],
            followRecords: [],
          } satisfies LeadItem)
          importedCount += 1
        })

        if (importedCount === 0) {
          return state
        }

        persistLeads(nextLeads)
        return { leads: nextLeads }
      })

      return { importedCount, skippedCount }
    },
    syncLeadsToCustomers: (leadIds, assigneeName, followRecordSelections) => {
      let syncedCount = 0
      let skippedCount = 0

      set((state) => {
        const nextAssigneeName = assigneeName.trim()
        if (!nextAssigneeName) {
          return state
        }
        const existing = new Set(state.customerLeadIds)
        const validLeadIds = new Set(state.leads.map((item) => item.id))
        const nextIds = [...state.customerLeadIds]
        const now = new Date().toISOString()
        const targetIds = new Set<number>()
        const importedFollowRecordIdsByLeadId: Record<number, string[]> = {}

        leadIds.forEach((leadId) => {
          if (!validLeadIds.has(leadId) || existing.has(leadId)) {
            skippedCount += 1
            return
          }
          const lead = state.leads.find((item) => item.id === leadId)
          const hasCustomSelection = !!followRecordSelections && Object.prototype.hasOwnProperty.call(followRecordSelections, leadId)
          importedFollowRecordIdsByLeadId[leadId] = hasCustomSelection
            ? [...(followRecordSelections?.[leadId] || [])]
            : [...(lead?.followRecords.map((record) => record.id) || [])]
          existing.add(leadId)
          nextIds.push(leadId)
          targetIds.add(leadId)
          syncedCount += 1
        })

        if (syncedCount === 0) {
          return state
        }

        const leads = state.leads.map((item) => targetIds.has(item.id) ? {
          ...item,
          customerOwnerName: nextAssigneeName,
          customerBelongStatus: 'assigned',
          customerPendingApplicantName: '',
          customerImportedFollowRecordIds: importedFollowRecordIdsByLeadId[item.id] || [],
          updatedAt: now,
        } satisfies LeadItem : item)
        const opportunities = reconcileOpportunities(state.opportunities, leads, nextIds)

        persistLeads(leads)
        persistCustomerLeadIds(nextIds)
        persistOpportunities(opportunities)
        return { customerLeadIds: nextIds, leads, opportunities }
      })

      return { syncedCount, skippedCount }
    },
    submitCustomerClaimApplications: (customerIds, applicantName, applicationReason) => {
      let createdCount = 0

      set((state) => {
        const now = new Date().toISOString()
        const customerIdSet = new Set(state.customerLeadIds)
        const targetIds = new Set<number>()

        customerIds.forEach((customerId) => {
          const customer = state.leads.find((item) => item.id === customerId)
          const alreadyAssigned = !!customer?.customerOwnerName

          if (!customerIdSet.has(customerId) || alreadyAssigned) {
            return
          }

          createdCount += 1
          targetIds.add(customerId)
        })

        if (createdCount === 0) {
          return state
        }

        const leads = state.leads.map((item) => targetIds.has(item.id) ? {
          ...item,
          customerBelongStatus: 'pending',
          customerPendingApplicantName: applicantName,
          updatedAt: now,
        } satisfies LeadItem : item)
        const customerApplications = state.customerApplications.map((item) => (
          item.status === 'pending' && item.customerIds.some((id) => targetIds.has(id))
            ? {
                ...item,
                status: 'rejected',
                reviewedAt: now,
                reviewerName: applicationReason || applicantName,
                assignedTo: applicantName,
              } satisfies CustomerClaimApplicationItem
            : item
        ))
        const assignedLeads = leads.map((item) => targetIds.has(item.id) ? {
          ...item,
          customerOwnerName: applicantName,
          customerBelongStatus: 'assigned',
          customerPendingApplicantName: '',
          updatedAt: now,
        } satisfies LeadItem : item)
        const opportunities = state.opportunities.map((item) => (
          targetIds.has(item.customerId)
            ? {
                ...item,
                ownerName: applicantName,
                updatedAt: now,
              } satisfies OpportunityItem
            : item
        ))

        persistCustomerApplications(customerApplications)
        persistLeads(assignedLeads)
        persistOpportunities(opportunities)
        return { customerApplications, leads: assignedLeads, opportunities }
      })

      return { createdCount }
    },
    submitCustomerTransferApplications: (customerIds, applicantName, assigneeName, applicationReason) => {
      let createdCount = 0

      set((state) => {
        const now = new Date().toISOString()
        const customerIdSet = new Set(state.customerLeadIds)
        const nextApplications = [...state.customerApplications]

        customerIds.forEach((customerId) => {
          const duplicated = state.customerApplications.some((item) => item.kind === 'transfer' && item.status === 'pending' && item.customerIds.includes(customerId))
          const customer = state.leads.find((item) => item.id === customerId)
          const canTransfer = !!customer && customer.customerOwnerName === applicantName && applicantName !== assigneeName

          if (!customerIdSet.has(customerId) || duplicated || !canTransfer) {
            return
          }

          createdCount += 1
          nextApplications.unshift(createCustomerApplication('transfer', customerId, applicantName, assigneeName, applicationReason, now))
        })

        if (createdCount === 0) {
          return state
        }

        persistCustomerApplications(nextApplications)
        return { customerApplications: nextApplications }
      })

      return { createdCount }
    },
    submitCustomerAbandonApplications: (customerIds, applicantName, applicationReason) => {
      let createdCount = 0

      set((state) => {
        const now = new Date().toISOString()
        const customerIdSet = new Set(state.customerLeadIds)
        const nextApplications = [...state.customerApplications]

        customerIds.forEach((customerId) => {
          const duplicated = state.customerApplications.some((item) => item.kind === 'abandon' && item.status === 'pending' && item.customerIds.includes(customerId))
          const customer = state.leads.find((item) => item.id === customerId)
          const canAbandon = !!customer && customer.customerOwnerName === applicantName

          if (!customerIdSet.has(customerId) || duplicated || !canAbandon) {
            return
          }

          createdCount += 1
          nextApplications.unshift(createCustomerApplication('abandon', customerId, applicantName, '', applicationReason, now))
        })

        if (createdCount === 0) {
          return state
        }

        persistCustomerApplications(nextApplications)
        return { customerApplications: nextApplications }
      })

      return { createdCount }
    },
    approveCustomerClaimApplication: (applicationId, reviewerName) => set((state) => {
      const target = state.customerApplications.find((item) => item.id === applicationId)
      if (!target) {
        return state
      }

      const reviewedAt = new Date().toISOString()
      const targetIdSet = new Set(target.customerIds)
      const approvedAssigneeName = target.assignedTo || target.applicantName
      const customerApplications = state.customerApplications.map((item) => {
        if (item.id === applicationId) {
          return {
            ...item,
            status: 'approved',
            reviewedAt,
            reviewerName,
            assignedTo: approvedAssigneeName,
          } satisfies CustomerClaimApplicationItem
        }

        if (target.kind === 'abandon' && item.status === 'pending' && item.customerIds.some((id) => targetIdSet.has(id))) {
          return {
            ...item,
            status: 'rejected',
            reviewedAt,
            reviewerName,
          } satisfies CustomerClaimApplicationItem
        }

        return item
      })
      const customerLeadIds = target.kind === 'abandon'
        ? state.customerLeadIds.filter((id) => !targetIdSet.has(id))
        : state.customerLeadIds
      const leads = state.leads.map((lead) => targetIdSet.has(lead.id) ? (
        target.kind === 'abandon'
          ? {
              ...lead,
              customerOwnerName: '',
              customerBelongStatus: undefined,
              customerPendingApplicantName: '',
              customerImportedFollowRecordIds: undefined,
              followRecords: lead.followRecords.filter((record) => record.title !== '新增客户商机' && !record.id.startsWith('manual-biz-')),
              updatedAt: reviewedAt,
            } satisfies LeadItem
          : {
              ...lead,
              customerOwnerName: approvedAssigneeName,
              customerBelongStatus: 'assigned',
              customerPendingApplicantName: '',
              updatedAt: reviewedAt,
            } satisfies LeadItem
      ) : lead)
      const opportunities = target.kind === 'abandon'
        ? state.opportunities.filter((item) => !targetIdSet.has(item.customerId))
        : state.opportunities.map((item) => (
            targetIdSet.has(item.customerId)
              ? {
                  ...item,
                  ownerName: approvedAssigneeName,
                  pendingOwnerName: '',
                  updatedAt: reviewedAt,
                } satisfies OpportunityItem
              : item
          ))
      const opportunityIdSet = new Set(opportunities.map((item) => item.id))
      const opportunityApplications = target.kind === 'abandon'
        ? state.opportunityApplications.filter((item) => item.opportunityIds.every((id) => opportunityIdSet.has(id)))
        : state.opportunityApplications
      const projects = target.kind === 'abandon'
        ? state.projects.filter((item) => !targetIdSet.has(item.customerId))
        : state.projects

      persistCustomerApplications(customerApplications)
      persistCustomerLeadIds(customerLeadIds)
      persistLeads(leads)
      persistOpportunities(opportunities)
      persistOpportunityApplications(opportunityApplications)
      persistProjects(projects)
      return { customerApplications, customerLeadIds, leads, opportunities, opportunityApplications, projects }
    }),
    rejectCustomerClaimApplication: (applicationId, reviewerName) => set((state) => {
      const target = state.customerApplications.find((item) => item.id === applicationId)
      if (!target) {
        return state
      }

      const reviewedAt = new Date().toISOString()
      const customerApplications = state.customerApplications.map((item) => item.id === applicationId ? ({
        ...item,
        status: 'rejected',
        reviewedAt,
        reviewerName,
      } satisfies CustomerClaimApplicationItem) : item)
      const leads = state.leads.map((lead) => target.customerIds.includes(lead.id) ? ({
        ...lead,
        customerOwnerName: target.applicantName,
        customerBelongStatus: 'assigned',
        customerPendingApplicantName: '',
        updatedAt: reviewedAt,
      } satisfies LeadItem) : lead)
      const opportunities = state.opportunities.map((item) => (
        target.customerIds.includes(item.customerId)
          ? {
              ...item,
              ownerName: target.applicantName,
              pendingOwnerName: '',
              updatedAt: reviewedAt,
            } satisfies OpportunityItem
          : item
      ))

      persistCustomerApplications(customerApplications)
      persistLeads(leads)
      persistOpportunities(opportunities)
      return { customerApplications, leads, opportunities }
    }),
    assignCustomers: (customerIds, assigneeName, operatorName) => set((state) => {
      const now = new Date().toISOString()
      const targetIds = new Set(customerIds)
      const leads = state.leads.map((lead) => targetIds.has(lead.id) ? ({
        ...lead,
        customerOwnerName: assigneeName,
        customerBelongStatus: 'assigned',
        customerPendingApplicantName: '',
        updatedAt: now,
      } satisfies LeadItem) : lead)
      const opportunities = state.opportunities.map((item) => (
        targetIds.has(item.customerId)
          ? {
              ...item,
              ownerName: assigneeName,
              updatedAt: now,
            } satisfies OpportunityItem
          : item
      ))
      const customerApplications = state.customerApplications.map((item) => (
        item.status === 'pending' && item.customerIds.some((id) => targetIds.has(id))
          ? {
              ...item,
              status: 'rejected',
              reviewedAt: now,
              reviewerName: operatorName,
              assignedTo: assigneeName,
            } satisfies CustomerClaimApplicationItem
          : item
      ))

      persistLeads(leads)
      persistCustomerApplications(customerApplications)
      persistOpportunities(opportunities)
      return { leads, customerApplications, opportunities }
    }),
    returnCustomersToLeads: (customerIds, _operatorName) => {
      let returnedCount = 0

      set((state) => {
        const targetIds = new Set(customerIds)
        const customerLeadIdSet = new Set(state.customerLeadIds)
        const nextCustomerLeadIds = state.customerLeadIds.filter((id) => {
          const shouldKeep = !targetIds.has(id)
          if (!shouldKeep && customerLeadIdSet.has(id)) {
            returnedCount += 1
          }
          return shouldKeep
        })

        if (returnedCount === 0) {
          return state
        }

        const leads = state.leads.map((lead) => targetIds.has(lead.id) ? ({
          ...lead,
          customerOwnerName: '',
          customerBelongStatus: undefined,
          customerPendingApplicantName: '',
          customerImportedFollowRecordIds: undefined,
          followRecords: lead.followRecords.filter((record) => record.title !== '新增客户商机' && !record.id.startsWith('manual-biz-')),
          updatedAt: new Date().toISOString(),
        } satisfies LeadItem) : lead)
        const customerApplications = state.customerApplications.filter((item) => !item.customerIds.some((id) => targetIds.has(id)))
        const opportunities = state.opportunities.filter((item) => !targetIds.has(item.customerId))
        const opportunityIdSet = new Set(opportunities.map((item) => item.id))
        const opportunityApplications = state.opportunityApplications.filter((item) => item.opportunityIds.every((id) => opportunityIdSet.has(id)))
        const projects = state.projects.filter((item) => !targetIds.has(item.customerId))

        persistLeads(leads)
        persistCustomerLeadIds(nextCustomerLeadIds)
        persistCustomerApplications(customerApplications)
        persistOpportunities(opportunities)
        persistOpportunityApplications(opportunityApplications)
        persistProjects(projects)
        return { leads, customerLeadIds: nextCustomerLeadIds, customerApplications, opportunities, opportunityApplications, projects }
      })

      return { returnedCount }
    },
    createOpportunity: (payload) => {
      let created = false
      let reason: 'customer_not_found' | 'duplicate' | undefined

      set((state) => {
        const lead = state.leads.find((item) => item.id === payload.customerId && state.customerLeadIds.includes(item.id))
        if (!lead) {
          reason = 'customer_not_found'
          return state
        }

        const nextOpportunityName = payload.opportunityName.trim() || `${lead.company || lead.name || `客户${lead.id}`}${payload.solutionName.trim()}商机`
        const duplicated = state.opportunities.some((item) => (
          item.customerId === payload.customerId
          && item.opportunityName.trim() === nextOpportunityName
          && (item.solutionName || item.productName).trim() === payload.solutionName.trim()
        ))
        if (duplicated) {
          reason = 'duplicate'
          return state
        }

        const nextOpportunity = createManualOpportunityFromCustomerLead(lead, {
          ...payload,
          opportunityName: nextOpportunityName,
        })
        const opportunities = [nextOpportunity, ...state.opportunities]
        created = true
        persistOpportunities(opportunities)
        return { opportunities }
      })

      return { created, reason, applicationCreated: false }
    },
    submitOpportunityTransferApplications: (opportunityIds, applicantName, assigneeName, applicationReason) => {
      let createdCount = 0

      set((state) => {
        const now = new Date().toISOString()
        const nextApplications = [...state.opportunityApplications]
        const targetIds = new Set<string>()

        opportunityIds.forEach((opportunityId) => {
          const duplicated = state.opportunityApplications.some((item) => item.kind === 'transfer' && item.status === 'pending' && item.opportunityIds.includes(opportunityId))
          const opportunity = state.opportunities.find((item) => item.id === opportunityId)
          const canTransfer = opportunity && opportunity.status !== 'closed' && opportunity.ownerName === applicantName && applicantName !== assigneeName

          if (!canTransfer || duplicated) {
            return
          }

          createdCount += 1
          targetIds.add(opportunityId)
          nextApplications.unshift(createOpportunityApplication('transfer', opportunityId, applicantName, assigneeName, applicationReason, now))
        })

        if (createdCount === 0) {
          return state
        }

        const opportunities = state.opportunities.map((item) => targetIds.has(item.id)
          ? {
              ...item,
              pendingOwnerName: assigneeName,
              updatedAt: now,
            } satisfies OpportunityItem
          : item)

        persistOpportunityApplications(nextApplications)
        persistOpportunities(opportunities)
        return { opportunityApplications: nextApplications, opportunities }
      })

      return { createdCount }
    },
    submitOpportunityCloseApplications: (opportunityIds, applicantName, applicationReason) => {
      let createdCount = 0

      set((state) => {
        const now = new Date().toISOString()
        const nextApplications = [...state.opportunityApplications]

        opportunityIds.forEach((opportunityId) => {
          const duplicated = state.opportunityApplications.some((item) => item.kind === 'close' && item.status === 'pending' && item.opportunityIds.includes(opportunityId))
          const opportunity = state.opportunities.find((item) => item.id === opportunityId)
          const canClose = opportunity && opportunity.status !== 'closed' && opportunity.ownerName === applicantName

          if (!canClose || duplicated) {
            return
          }

          createdCount += 1
          nextApplications.unshift(createOpportunityApplication('close', opportunityId, applicantName, '', applicationReason, now))
        })

        if (createdCount === 0) {
          return state
        }

        persistOpportunityApplications(nextApplications)
        return { opportunityApplications: nextApplications }
      })

      return { createdCount }
    },
    approveOpportunityClaimApplication: (applicationId, reviewerName) => set((state) => {
      const target = state.opportunityApplications.find((item) => item.id === applicationId)
      if (!target) {
        return state
      }

      const reviewedAt = new Date().toISOString()
      const opportunityApplications = state.opportunityApplications.map((item) => item.id === applicationId ? ({
        ...item,
        status: 'approved',
        reviewedAt,
        reviewerName,
      } satisfies OpportunityClaimApplicationItem) : item)
      const opportunities = state.opportunities.map((item) => {
        if (!target.opportunityIds.includes(item.id)) {
          return item
        }

        if (target.kind === 'close') {
          return {
            ...item,
            status: 'closed',
            closeReason: target.applicationReason || item.closeReason,
            updatedAt: reviewedAt,
          } satisfies OpportunityItem
        }

        return {
          ...item,
          ownerName: target.assignedTo || item.ownerName,
          pendingOwnerName: '',
          updatedAt: reviewedAt,
        } satisfies OpportunityItem
      })

      persistOpportunityApplications(opportunityApplications)
      persistOpportunities(opportunities)
      return { opportunityApplications, opportunities }
    }),
    rejectOpportunityClaimApplication: (applicationId, reviewerName) => set((state) => {
      const target = state.opportunityApplications.find((item) => item.id === applicationId)
      if (!target) {
        return state
      }

      const reviewedAt = new Date().toISOString()
      const opportunityApplications = state.opportunityApplications.map((item) => item.id === applicationId ? ({
        ...item,
        status: 'rejected',
        reviewedAt,
        reviewerName,
      } satisfies OpportunityClaimApplicationItem) : item)
      const opportunities = state.opportunities.map((item) => (
        target.kind === 'transfer' && target.opportunityIds.includes(item.id)
          ? {
              ...item,
              pendingOwnerName: '',
              updatedAt: reviewedAt,
            } satisfies OpportunityItem
          : item
      ))

      persistOpportunityApplications(opportunityApplications)
      persistOpportunities(opportunities)
      return { opportunityApplications, opportunities }
    }),
    updateOpportunity: (id, payload) => set((state) => {
      const opportunities = state.opportunities.map((item) => item.id === id ? {
        ...item,
        ...payload,
        updatedAt: new Date().toISOString(),
      } : item)
      persistOpportunities(opportunities)
      return { opportunities }
    }),
    patchOpportunity: (id, patch) => set((state) => {
      const opportunities = state.opportunities.map((item) => {
        if (item.id !== id) {
          return item
        }

        const stage = patch.stage ?? item.stage
        return {
          ...item,
          ...patch,
          stage,
          stageProgress: patch.stageProgress ?? (stage !== item.stage ? createStageProgressFromStage(stage, new Date().toISOString()) : item.stageProgress),
          updatedAt: new Date().toISOString(),
        } satisfies OpportunityItem
      })
      persistOpportunities(opportunities)
      return { opportunities }
    }),
    assignOpportunities: (opportunityIds, assigneeName) => {
      let assignedCount = 0

      set((state) => {
        const targetIds = new Set(opportunityIds)
        const now = new Date().toISOString()
        const opportunities = state.opportunities.map((item) => {
          if (!targetIds.has(item.id)) {
            return item
          }

          assignedCount += 1
          return {
            ...item,
            ownerName: assigneeName,
            pendingOwnerName: '',
            updatedAt: now,
          } satisfies OpportunityItem
        })
        const opportunityApplications = state.opportunityApplications.map((item) => {
          if (item.status !== 'pending' || !item.opportunityIds.some((id) => targetIds.has(id))) {
            return item
          }
          return {
            ...item,
            status: item.assignedTo === assigneeName ? 'approved' : 'rejected',
            reviewedAt: now,
            reviewerName: assigneeName,
          } satisfies OpportunityClaimApplicationItem
        })

        if (assignedCount === 0) {
          return state
        }

        persistOpportunities(opportunities)
        persistOpportunityApplications(opportunityApplications)
        return { opportunities, opportunityApplications }
      })

      return { assignedCount }
    },
    closeOpportunity: (opportunityId, reason) => {
      let closed = false

      set((state) => {
        const now = new Date().toISOString()
        const opportunities = state.opportunities.map((item) => {
          if (item.id !== opportunityId || item.status === 'closed') {
            return item
          }

          closed = true
          return {
            ...item,
            status: 'closed',
            closeReason: reason,
            updatedAt: now,
          } satisfies OpportunityItem
        })

        if (!closed) {
          return state
        }

        persistOpportunities(opportunities)
        return { opportunities }
      })

      return { closed }
    },
    convertOpportunityToProject: (opportunityId, operatorName) => {
      let converted = false

      set((state) => {
        const now = new Date().toISOString()
        let nextProject: ProjectItem | null = null
        const opportunities = state.opportunities.map((item) => {
          if (item.id !== opportunityId || item.relatedProjects.length > 0) {
            return item
          }

          converted = true
          nextProject = createProjectFromOpportunity(item, operatorName)
          const nextOrderInfos = item.orderInfos.length > 0 ? item.orderInfos : [
            {
              id: `${item.id}-order-${Date.now()}`,
              name: `${item.customerName}${item.productName}签约订单`,
              status: '待履约',
              amount: item.expectedAmount,
              updatedAt: now,
            },
          ]
          return {
            ...item,
            stage: 'delivery_acceptance',
            stageProgress: createStageProgressFromStage('delivery_acceptance', now),
            relatedProjects: [
              {
                id: nextProject.id,
                name: nextProject.name,
                status: getProjectStatusText(nextProject.status),
                manager: nextProject.ownerName,
                updatedAt: nextProject.updatedAt,
              },
            ],
            orderInfos: nextOrderInfos,
            updatedAt: now,
          } satisfies OpportunityItem
        })

        if (!converted) {
          return state
        }

        const projects = nextProject ? [nextProject, ...state.projects] : state.projects
        const syncedOpportunities = syncOpportunityProjectSummaries(opportunities, projects)
        persistOpportunities(syncedOpportunities)
        persistProjects(projects)
        return { opportunities: syncedOpportunities, projects }
      })

      return { converted }
    },
    createProject: (payload) => {
      let created = false
      let reason: 'opportunity_not_found' | 'duplicate' | undefined

      set((state) => {
        const opportunity = state.opportunities.find((item) => item.id === payload.opportunityId)
        if (!opportunity) {
          reason = 'opportunity_not_found'
          return state
        }

        const duplicated = state.projects.some((item) => (
          item.opportunityId === payload.opportunityId
          && item.name.trim() === payload.name.trim()
        ))
        if (duplicated) {
          reason = 'duplicate'
          return state
        }

        const nextProject = createManualProject({
          name: payload.name,
          customerId: opportunity.customerId,
          customerName: opportunity.customerName,
          opportunityId: opportunity.id,
          opportunityName: opportunity.opportunityName,
          ownerName: payload.ownerName || opportunity.ownerName || '待分配',
          status: payload.status,
          startDate: payload.startDate,
          endDate: payload.endDate,
        })
        const projects = [nextProject, ...state.projects]
        const opportunities = syncOpportunityProjectSummaries(state.opportunities.map((item) => (
          item.id === opportunity.id
            ? {
                ...item,
                relatedProjects: [
                  ...item.relatedProjects,
                  {
                    id: nextProject.id,
                    name: nextProject.name,
                    status: getProjectStatusText(nextProject.status),
                    manager: nextProject.ownerName,
                    updatedAt: nextProject.updatedAt,
                  },
                ],
              } satisfies OpportunityItem
            : item
        )), projects)

        created = true
        persistProjects(projects)
        persistOpportunities(opportunities)
        return { projects, opportunities }
      })

      return { created, reason }
    },
    patchProject: (projectId, patch) => set((state) => {
      const projects = state.projects.map((item) => item.id === projectId ? {
        ...item,
        ...patch,
        updatedAt: new Date().toISOString(),
      } : item)
      const opportunities = syncOpportunityProjectSummaries(state.opportunities, projects)
      persistProjects(projects)
      persistOpportunities(opportunities)
      return { projects, opportunities }
    }),
    createProjectTask: (projectId, payload) => {
      let created = false

      set((state) => {
        const now = new Date().toISOString()
        const projects = state.projects.map((item) => {
          if (item.id !== projectId) {
            return item
          }

          created = true
          return {
            ...item,
            updatedAt: now,
            tasks: [
              {
                id: `task-${projectId}-${Date.now()}`,
                name: payload.name,
                ownerName: payload.ownerName || '待分配',
                dueDate: payload.dueDate,
                status: 'pending',
                description: payload.description,
                updatedAt: now,
              },
              ...item.tasks,
            ],
          } satisfies ProjectItem
        })

        if (!created) {
          return state
        }

        const opportunities = syncOpportunityProjectSummaries(state.opportunities, projects)
        persistProjects(projects)
        persistOpportunities(opportunities)
        return { projects, opportunities }
      })

      return { created }
    },
    updateProjectTaskStatus: (projectId, taskId, status) => {
      let updated = false

      set((state) => {
        const now = new Date().toISOString()
        const projects = state.projects.map((item) => {
          if (item.id !== projectId) {
            return item
          }

          const tasks = item.tasks.map((task) => {
            if (task.id !== taskId) {
              return task
            }
            updated = true
            return { ...task, status, updatedAt: now }
          })

          return updated
            ? { ...item, tasks, updatedAt: now } satisfies ProjectItem
            : item
        })

        if (!updated) {
          return state
        }

        const opportunities = syncOpportunityProjectSummaries(state.opportunities, projects)
        persistProjects(projects)
        persistOpportunities(opportunities)
        return { projects, opportunities }
      })

      return { updated }
    },
    addProjectDocumentVersion: (projectId, payload) => {
      let created = false

      set((state) => {
        const now = new Date().toISOString()
        const projects = state.projects.map((item) => {
          if (item.id !== projectId) {
            return item
          }

          const existing = item.documents.find((doc) => doc.name === payload.name)
          let documents = item.documents
          if (existing) {
            const nextVersion = `V${existing.versions.length + 1}.0`
            const version: ProjectDocumentVersionItem = {
              id: `doc-version-${projectId}-${Date.now()}`,
              version: nextVersion,
              uploadedAt: now,
              uploadedBy: payload.uploadedBy,
              remark: payload.remark,
            }
            documents = item.documents.map((doc) => doc.id === existing.id ? {
              ...doc,
              latestVersion: nextVersion,
              uploadedAt: now,
              uploadedBy: payload.uploadedBy,
              versions: [version, ...doc.versions],
            } : doc)
          } else {
            documents = [
              {
                id: `doc-${projectId}-${Date.now()}`,
                name: payload.name,
                category: payload.category,
                latestVersion: 'V1.0',
                uploadedAt: now,
                uploadedBy: payload.uploadedBy,
                versions: [
                  {
                    id: `doc-version-${projectId}-${Date.now()}`,
                    version: 'V1.0',
                    uploadedAt: now,
                    uploadedBy: payload.uploadedBy,
                    remark: payload.remark,
                  },
                ],
              },
              ...item.documents,
            ]
          }

          created = true
          return {
            ...item,
            documents,
            updatedAt: now,
          } satisfies ProjectItem
        })

        if (!created) {
          return state
        }

        const opportunities = syncOpportunityProjectSummaries(state.opportunities, projects)
        persistProjects(projects)
        persistOpportunities(opportunities)
        return { projects, opportunities }
      })

      return { created }
    },
    pushToast: (type, message, duration) => set((state) => ({
      toasts: [
        ...state.toasts,
        {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          type,
          message,
          duration: duration ?? TOAST_DURATION_MS[type],
        },
      ],
    })),
    dismissToast: (id) => set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    })),
  }
})
