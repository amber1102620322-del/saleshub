import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Download, MoreVertical, Plus, RefreshCw, Search, Send, Trash2, Upload } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getMarketingLeadDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { FollowStatus, LeadItem } from '@/types/app'
import { formatServerTimestamp, SERVER_NOW } from '@/utils/date'
import { buildMockResearchReport, defaultUsers } from '@/utils/mock'

type PublicLeadFilterState = {
  keyword: string
}

type ClaimConfirmState =
  | { open: false; leadIds: number[]; mode: 'single' | 'batch' }
  | { open: true; leadIds: number[]; mode: 'single' | 'batch' }

type AssignDialogState =
  | { open: false; leadIds: number[] }
  | { open: true; leadIds: number[] }

type DeleteLeadConfirmState =
  | { open: false; lead: null }
  | { open: true; lead: LeadItem }

type PublicLeadCreateFormState = {
  phone: string
  wechatId: string
  name: string
  company: string
  acquisitionPlatform: string
  acquisitionAccount: string
  marketOwner: string
  status: '' | FollowStatus
  industry: string
  scenario: string
  remark: string
}

type CreateEntryMode = 'manual' | 'image'
type RecognitionStatus = 'idle' | 'recognizing' | 'recognized' | 'failed'

type RecognitionImageItem = {
  id: string
  fileName: string
  previewUrl: string
}

type RecognizedLeadDraft = PublicLeadCreateFormState & {
  id: string
  sourceImageId: string
  sourceImageName: string
  recognitionSummary: string
}

const STORAGE_KEY = 'marketing-public-leads-filters'
const DEFAULT_PAGE_SIZE = 10
const createStatusOptions: Array<{ value: FollowStatus, label: string }> = [
  { value: 'wechat_added', label: '已加微信' },
  { value: 'ready_to_contact', label: '准备沟通' },
  { value: 'following', label: '跟进中' },
  { value: 'project_established', label: '已立项' },
  { value: 'closed', label: '关闭跟进' },
]
const baseAcquisitionPlatformOptions = ['展会获客', '官网留资', '渠道转介绍', '企微私域', '销售自拓']
const baseAcquisitionAccountOptions = ['孙勤佳IP获客', '产品测评号', '品牌直播间', '老客户转介绍', '企业官网']
const baseIndustryCreateOptions = ['零售商超', '餐饮连锁', '服饰鞋帽', '医药健康', '3C 数码']
const emptyCreateForm: PublicLeadCreateFormState = {
  phone: '',
  wechatId: '',
  name: '',
  company: '',
  acquisitionPlatform: '',
  acquisitionAccount: '',
  marketOwner: '',
  status: '',
  industry: '',
  scenario: '',
  remark: '',
}

function getDefaultFilters(): PublicLeadFilterState {
  return {
    keyword: '',
  }
}

function readFilters(): PublicLeadFilterState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return getDefaultFilters()
    return { ...getDefaultFilters(), ...JSON.parse(raw) as Partial<PublicLeadFilterState> }
  } catch {
    return getDefaultFilters()
  }
}

function getStatusLabel(status: LeadItem['status']) {
  if (status === 'following') return '跟进中'
  if (status === 'project_established') return '已转化'
  if (status === 'closed') return '已关闭'
  return '待跟进'
}

function isOlderThanSevenDays(dateText: string) {
  const now = new Date(SERVER_NOW).getTime()
  const target = new Date(dateText).getTime()
  return now - target > 7 * 24 * 60 * 60 * 1000
}

export default function MarketingPublicLeadsPage() {
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const leads = useAppStore((state) => state.leads)
  const createLead = useAppStore((state) => state.createLead)
  const deleteLead = useAppStore((state) => state.deleteLead)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const toggleDirectorTestView = useAppStore((state) => state.toggleDirectorTestView)
  const submitLeadClaimApplications = useAppStore((state) => state.submitLeadClaimApplications)
  const assignPublicLeads = useAppStore((state) => state.assignPublicLeads)
  const pushToast = useAppStore((state) => state.pushToast)

  const [filters, setFilters] = useState<PublicLeadFilterState>(getDefaultFilters)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pageJumpValue, setPageJumpValue] = useState('')
  const [actionMenuOpen, setActionMenuOpen] = useState(false)
  const [claimConfirm, setClaimConfirm] = useState<ClaimConfirmState>({ open: false, leadIds: [], mode: 'batch' })
  const [assignDialog, setAssignDialog] = useState<AssignDialogState>({ open: false, leadIds: [] })
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteLeadConfirmState>({ open: false, lead: null })
  const [assigneeName, setAssigneeName] = useState(defaultUsers[0]?.name ?? '')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [createMode, setCreateMode] = useState<CreateEntryMode>('manual')
  const [createDialogDirty, setCreateDialogDirty] = useState(false)
  const [createCloseConfirmOpen, setCreateCloseConfirmOpen] = useState(false)
  const [createSaving, setCreateSaving] = useState(false)
  const [createForm, setCreateForm] = useState<PublicLeadCreateFormState>(emptyCreateForm)
  const [recognitionStatus, setRecognitionStatus] = useState<RecognitionStatus>('idle')
  const [recognitionError, setRecognitionError] = useState('')
  const [recognitionImages, setRecognitionImages] = useState<RecognitionImageItem[]>([])
  const [recognizedLeads, setRecognizedLeads] = useState<RecognizedLeadDraft[]>([])
  const [acquisitionPlatformOptions, setAcquisitionPlatformOptions] = useState(baseAcquisitionPlatformOptions)
  const [acquisitionAccountOptions, setAcquisitionAccountOptions] = useState(baseAcquisitionAccountOptions)
  const [industryCreateOptions, setIndustryCreateOptions] = useState(baseIndustryCreateOptions)

  useEffect(() => {
    document.title = '线索公海 - AI营销管理平台'
    const nextFilters = readFilters()
    setFilters(nextFilters)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest('.public-lead-menu')) {
        setActionMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
    setPage(1)
    setSelectedIds([])
  }, [filters])

  const visibleLeads = useMemo(() => {
    const keyword = filters.keyword.trim()
    return leads.filter((item) => {
      const publicLeadMatched = !item.owner
      const keywordMatched = !keyword || [item.company, item.name, item.phone].join('').includes(keyword)
      return publicLeadMatched && keywordMatched
    }).sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
  }, [filters, leads])

  const totalPages = Math.max(1, Math.ceil(visibleLeads.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const currentPageLeads = visibleLeads.slice(startIndex, startIndex + pageSize)
  const allChecked = currentPageLeads.length > 0 && currentPageLeads.every((item) => selectedIds.includes(item.id))
  const assigneeOptions = useMemo(() => {
    const names = new Set<string>(defaultUsers.map((item) => item.name))
    leads.forEach((item) => {
      if (item.owner) names.add(item.owner)
    })
    return Array.from(names)
  }, [leads])
  const marketOwnerOptions = useMemo(() => {
    const names = new Set<string>(defaultUsers.map((item) => item.name))
    if (currentUser?.name) {
      names.add(currentUser.name)
    }
    leads.forEach((item) => {
      if (item.owner) names.add(item.owner)
    })
    return Array.from(names)
  }, [currentUser?.name, leads])

  const manualCreateInvalid = !/^\d{11}$/.test(createForm.phone.trim())
    || !createForm.acquisitionPlatform.trim()
  const imageCreateInvalid = !createForm.acquisitionPlatform.trim()
    || recognizedLeads.length === 0
    || recognizedLeads.some((item) => !/^\d{11}$/.test(item.phone.trim()))
  const createRequiredMissing = createMode === 'manual' ? manualCreateInvalid : imageCreateInvalid

  const resetRecognitionState = () => {
    setRecognitionStatus('idle')
    setRecognitionError('')
    setRecognitionImages((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.previewUrl))
      return []
    })
    setRecognizedLeads([])
  }

  const handleReset = () => {
    setFilters(getDefaultFilters())
    setActionMenuOpen(false)
  }

  const handlePageJump = (value: number) => {
    if (!value || value < 1 || value > totalPages) {
      pushToast('warning', `请输入 1 到 ${totalPages} 之间的页码。`)
      return
    }
    setPage(value)
  }

  const updateCreateForm = <K extends keyof PublicLeadCreateFormState>(field: K, value: PublicLeadCreateFormState[K]) => {
    setCreateForm((prev) => ({ ...prev, [field]: value }))
    setCreateDialogDirty(true)
  }

  const registerCustomOption = (value: string, setOptions: React.Dispatch<React.SetStateAction<string[]>>) => {
    const nextValue = value.trim()
    if (!nextValue) {
      return
    }
    setOptions((prev) => prev.includes(nextValue) ? prev : [...prev, nextValue])
  }

  const openCreateDialog = () => {
    resetRecognitionState()
    setCreateForm({
      ...emptyCreateForm,
      marketOwner: currentUser?.name || defaultUsers[0]?.name || '',
    })
    setCreateMode('manual')
    setCreateDialogDirty(false)
    setCreateCloseConfirmOpen(false)
    setCreateSaving(false)
    setCreateDialogOpen(true)
  }

  const closeCreateDialog = () => {
    if (createDialogDirty) {
      setCreateCloseConfirmOpen(true)
      return
    }
    resetRecognitionState()
    setCreateDialogOpen(false)
    setCreateDialogDirty(false)
  }

  const commitCreateForms = (forms: PublicLeadCreateFormState[], dataSource: '人工录入' | '图片识别') => {
    setCreateSaving(true)

    window.setTimeout(() => {
      let nextLeadId = leads.length === 0 ? 1 : Math.max(...leads.map((item) => item.id)) + 1
      const baseTime = new Date(SERVER_NOW).getTime()

      forms.forEach((form, index) => {
        const now = new Date(baseTime + index * 1000).toISOString()
        const basePayload = {
          name: form.name.trim(),
          phone: form.phone.trim(),
          wechatId: form.wechatId.trim(),
          company: form.company.trim() || '未填写公司',
          owner: form.marketOwner.trim(),
          sharedUsers: [],
          status: form.status || 'ready_to_contact',
          firstContactDate: '',
          productType: '',
          acquisitionChannel: form.acquisitionPlatform.trim(),
          trafficPlatform: form.acquisitionPlatform.trim(),
          acquisitionAccount: form.acquisitionAccount.trim(),
          industry: form.industry.trim(),
          scenario: form.scenario.trim(),
          remark: form.remark.trim(),
          rawChatProgress: '',
          dataSource,
          aiSuggestion: '建议优先确认客户决策链路、预算范围与落地时间，再针对场景输出解决方案。',
          closeReason: (form.status || 'ready_to_contact') === 'closed' ? '新建线索时已标记为关闭跟进。' : '',
          closedAt: (form.status || 'ready_to_contact') === 'closed' ? now : '',
          lastSyncedAt: now,
          researchStatus: 'completed' as const,
          researchRequestedAt: now,
          researchCompletedAt: now,
          researchReport: null,
          nurtureStatus: 'disabled' as const,
          nurtureStartedAt: '',
          nurtureStoppedAt: '',
          nurtureDailyReports: [],
          followRecords: [],
        }

        const previewLead: LeadItem = {
          id: nextLeadId,
          createdAt: now,
          updatedAt: now,
          ...basePayload,
        }

        createLead({
          ...basePayload,
          researchReport: buildMockResearchReport(previewLead, now),
        })
        nextLeadId += 1
      })

      pushToast('success', forms.length === 1 ? '线索已新建，并已自动补充公司信息反查内容。' : `已入库 ${forms.length} 条识别线索，并自动补充公司信息反查内容。`)
      resetRecognitionState()
      setCreateSaving(false)
      setCreateDialogOpen(false)
      setCreateDialogDirty(false)
      setPage(1)
    }, 720)
  }

  const submitCreateDialog = () => {
    if (createRequiredMissing) {
      pushToast('warning', createMode === 'manual' ? '请完善必填项并检查手机号格式。' : '请先完成图片识别，并检查识别结果中的手机号。')
      return
    }

    if (createMode === 'manual') {
      commitCreateForms([createForm], '人工录入')
      return
    }

    commitCreateForms(recognizedLeads, '图片识别')
  }

  const handleCreateModeChange = (mode: CreateEntryMode) => {
    setCreateMode(mode)
    setCreateDialogDirty(true)
  }

  const handleCreatePlatformChange = (value: string) => {
    updateCreateForm('acquisitionPlatform', value)
    if (createMode === 'image') {
      setRecognizedLeads((prev) => prev.map((item) => ({ ...item, acquisitionPlatform: value })))
    }
  }

  const handleRecognitionImageUpload = (files: FileList | null) => {
    if (!files || files.length === 0) {
      return
    }

    const nextItems = Array.from(files).map((file, index) => ({
      id: `recognition-image-${Date.now()}-${index}`,
      fileName: file.name,
      previewUrl: URL.createObjectURL(file),
    }))

    setRecognitionImages((prev) => [...prev, ...nextItems])
    setRecognitionStatus('idle')
    setRecognitionError('')
    setCreateDialogDirty(true)
  }

  const handleRecognitionImageRemove = (imageId: string) => {
    setRecognitionImages((prev) => {
      const target = prev.find((item) => item.id === imageId)
      if (target) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((item) => item.id !== imageId)
    })
    setRecognizedLeads((prev) => prev.filter((item) => item.sourceImageId !== imageId))
    setRecognitionStatus((prev) => {
      const nextCount = recognitionImages.filter((item) => item.id !== imageId).length
      return nextCount === 0 ? 'idle' : prev
    })
    setCreateDialogDirty(true)
  }

  const handleRecognizeImages = () => {
    if (!createForm.acquisitionPlatform.trim()) {
      pushToast('warning', '请先填写获客平台，再上传图片识别。')
      return
    }
    if (recognitionImages.length === 0) {
      pushToast('warning', '请先上传至少一张图片。')
      return
    }

    setRecognitionStatus('recognizing')
    setRecognitionError('')

    window.setTimeout(() => {
      try {
        const drafts = recognitionImages.map((item, index) => buildRecognizedLeadDraft(item, index, createForm.acquisitionPlatform.trim(), currentUser?.name || defaultUsers[0]?.name || ''))
        setRecognizedLeads(drafts)
        setRecognitionStatus('recognized')
        setCreateDialogDirty(true)
        pushToast('success', `已完成 ${drafts.length} 张图片识别，请确认识别结果后入库。`)
      } catch {
        setRecognitionStatus('failed')
        setRecognitionError('图片识别失败，请重新上传图片后重试。')
      }
    }, 960)
  }

  const updateRecognizedLead = <K extends keyof PublicLeadCreateFormState>(draftId: string, field: K, value: PublicLeadCreateFormState[K]) => {
    setRecognizedLeads((prev) => prev.map((item) => item.id === draftId ? { ...item, [field]: value } : item))
    setCreateDialogDirty(true)
  }

  const removeRecognizedLead = (draftId: string) => {
    setRecognizedLeads((prev) => {
      const next = prev.filter((item) => item.id !== draftId)
      if (next.length === 0 && recognitionStatus === 'recognized') {
        setRecognitionStatus('idle')
      }
      return next
    })
    setCreateDialogDirty(true)
  }

  const handleCheckAll = (checked: boolean) => {
    setSelectedIds(checked ? currentPageLeads.map((item) => item.id) : [])
  }

  const handleCheckRow = (leadId: number, checked: boolean) => {
    setSelectedIds((prev) => checked ? [...new Set([...prev, leadId])] : prev.filter((id) => id !== leadId))
  }

  const handleBatchClaim = () => {
    if (selectedIds.length === 0) {
      pushToast('warning', isDirectorTestView ? '请先勾选需要指派的线索。' : '请先勾选需要领取的线索。')
      return
    }

    if (isDirectorTestView) {
      setAssigneeName((prev) => prev || assigneeOptions[0] || '')
      setAssignDialog({ open: true, leadIds: selectedIds })
      return
    }

    setClaimConfirm({ open: true, leadIds: selectedIds, mode: 'batch' })
  }

  const handleSingleClaim = (leadId: number) => {
    if (isDirectorTestView) {
      setAssigneeName((prev) => prev || assigneeOptions[0] || '')
      setAssignDialog({ open: true, leadIds: [leadId] })
      return
    }
    setClaimConfirm({ open: true, leadIds: [leadId], mode: 'single' })
  }

  const handleConfirmClaim = () => {
    const count = claimConfirm.leadIds.length
    if (count === 0) {
      setClaimConfirm({ open: false, leadIds: [], mode: 'batch' })
      return
    }

    const result = submitLeadClaimApplications(claimConfirm.leadIds, currentUser?.name || '当前用户')
    if (result.claimedCount === 0) {
      pushToast('warning', '所选线索已被领取，请刷新后重试。')
      setClaimConfirm({ open: false, leadIds: [], mode: 'batch' })
      return
    }

    if (result.skippedCount > 0) {
      pushToast('warning', `${result.skippedCount} 条线索已被他人领取，本次仅成功领取 ${result.claimedCount} 条。`)
    } else {
      pushToast('success', `已成功领取 ${result.claimedCount} 条线索。`)
    }
    setSelectedIds([])
    setClaimConfirm({ open: false, leadIds: [], mode: 'batch' })
  }

  const handleAssignConfirm = () => {
    if (assignDialog.leadIds.length === 0 || !assigneeName) {
      setAssignDialog({ open: false, leadIds: [] })
      return
    }

    assignPublicLeads(assignDialog.leadIds, assigneeName, currentUser?.name || '销售总监')
    pushToast('success', `已将 ${assignDialog.leadIds.length} 条线索指派给 ${assigneeName}。`)
    setSelectedIds([])
    setAssignDialog({ open: false, leadIds: [] })
  }

  const handleExport = () => {
    const rows = visibleLeads

    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的线索数据。')
      return
    }

    const columns: Array<{ title: string, value: (row: LeadItem) => string }> = [
      { title: '线索ID', value: (row) => `XS${`${row.id}`.padStart(4, '0')}` },
      { title: '公司名称', value: (row) => row.company || '' },
      { title: '联系人', value: (row) => row.name || '' },
      { title: '手机号', value: (row) => row.phone || '' },
      { title: '微信号', value: (row) => row.wechatId || '' },
      { title: '获客渠道', value: (row) => row.acquisitionChannel || '' },
      { title: '行业分类', value: (row) => row.industry || '' },
      { title: '创建时间', value: (row) => formatServerTimestamp(row.createdAt, SERVER_NOW) },
      { title: '跟进状态', value: (row) => getStatusLabel(row.status) },
    ]

    const html = `
      <table>
        <thead>
          <tr>${columns.map((column) => `<th>${column.title}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows.map((row) => `<tr>${columns.map((column) => `<td>${escapeCell(column.value(row))}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    `

    const blob = new Blob([`\ufeff${html}`], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `线索公海筛选结果_${Date.now()}.xls`
    link.click()
    URL.revokeObjectURL(url)
    setActionMenuOpen(false)

    pushToast('success', `已导出 ${rows.length} 条线索公海。`)
  }

  const handleDeleteLead = () => {
    if (!deleteConfirm.open || !deleteConfirm.lead) {
      setDeleteConfirm({ open: false, lead: null })
      return
    }

    deleteLead(deleteConfirm.lead.id)
    setSelectedIds((prev) => prev.filter((id) => id !== deleteConfirm.lead.id))
    pushToast('success', '线索已删除。')
    setDeleteConfirm({ open: false, lead: null })
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header public-lead-table-header">
          <div className="title-row public-lead-title-row">
            <div className="public-lead-title-main">
              <h2>线索公海</h2>
              <button type="button" className="count-tag count-tag-action" onClick={toggleDirectorTestView}>
                当前用户：{currentUser?.name || '未登录'} {isDirectorTestView ? '· 销售总监视角' : '· 点击切换销售总监视角'}
              </button>
              <span className="count-tag">共 {visibleLeads.length} 条</span>
            </div>
            <div className="toolbar-actions toolbar-actions-right public-lead-header-actions">
              <button type="button" className="primary-btn toolbar-solid-btn" onClick={openCreateDialog}>
                <Plus size={16} />
                <span>新增线索</span>
              </button>
              <button type="button" className="primary-btn toolbar-solid-btn" onClick={handleBatchClaim}>
                <Send size={16} />
                <span>{isDirectorTestView ? '批量指派' : '批量领取'}</span>
              </button>
              <div className="public-lead-menu">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="更多操作"
                  title="更多操作"
                  onClick={() => setActionMenuOpen((prev) => !prev)}
                >
                  <MoreVertical size={16} />
                </button>
                {actionMenuOpen && (
                  <div className="public-lead-menu-panel">
                    <button type="button" className="dropdown-link" onClick={handleExport}>
                      <Download size={16} />
                      <span>导出当前筛选结果</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="toolbar-filters public-lead-filters-inline">
            <label className="search-box product-filter-field search-box-field">
              <span>关键词搜索</span>
              <div className="search-box-input-wrap">
                <Search size={16} />
                <input
                  value={filters.keyword}
                  onChange={(event) => setFilters((prev) => ({ ...prev, keyword: event.target.value }))}
                  placeholder="搜索公司名称 / 联系人 / 手机号"
                />
              </div>
            </label>
            <button
              type="button"
              className="icon-btn"
              onClick={handleReset}
              aria-label="一键重置"
              title="一键重置"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th className="checkbox-col">
                  <input className="table-checkbox" type="checkbox" checked={allChecked} onChange={(event) => handleCheckAll(event.target.checked)} />
                </th>
                <th>线索ID</th>
                <th>公司名称</th>
                <th>联系人</th>
                <th>手机号</th>
                <th>获客渠道</th>
                <th>行业分类</th>
                <th>创建时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {currentPageLeads.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <div className="table-empty">
                      <strong>暂无符合条件的线索公海</strong>
                    </div>
                  </td>
                </tr>
              )}

              {currentPageLeads.map((lead) => (
                <tr key={lead.id}>
                  <td className="checkbox-col">
                    <input
                      className="table-checkbox"
                      type="checkbox"
                      checked={selectedIds.includes(lead.id)}
                      onChange={(event) => handleCheckRow(lead.id, event.target.checked)}
                    />
                  </td>
                  <td className="cell-strong">{lead.id}</td>
                  <td>{lead.company || '未填写'}</td>
                  <td>{lead.name || '未填写'}</td>
                  <td>{lead.phone}</td>
                  <td>{lead.acquisitionChannel || '未填写'}</td>
                  <td>{lead.industry || '未填写'}</td>
                  <td className={isOlderThanSevenDays(lead.createdAt) ? 'cell-stale' : ''}>{formatServerTimestamp(lead.createdAt, SERVER_NOW)}</td>
                  <td className="actions-col">
                    <button
                      type="button"
                      className={`table-link ${isDirectorTestView ? '' : 'table-link-centered'}`.trim()}
                      onClick={() => handleSingleClaim(lead.id)}
                    >
                      {isDirectorTestView ? '指派' : '领取'}
                    </button>
                    {isDirectorTestView && (
                      <>
                        <button type="button" className="table-link" onClick={() => navigate(getMarketingLeadDetailRoute(lead.id))}>详情</button>
                        <button type="button" className="table-link danger" onClick={() => setDeleteConfirm({ open: true, lead })}>删除</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          <div className="page-size-picker">
            <span>每页显示</span>
            <select value={pageSize} onChange={(event) => {
              setPageSize(Number(event.target.value))
              setPage(1)
            }}>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>条</span>
          </div>
          <div className="pagination-bar">
            <button
              type="button"
              className="page-btn"
              disabled={safePage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              aria-label="上一页"
              title="上一页"
            >
              <ChevronLeft size={16} />
            </button>
            {buildPageList(totalPages, safePage).map((item, index) => item === 'ellipsis' ? (
              <span key={`ellipsis-${index}`} className="page-ellipsis">...</span>
            ) : (
              <button key={item} type="button" className={`page-btn ${item === safePage ? 'active' : ''}`} onClick={() => setPage(item)}>
                {item}
              </button>
            ))}
            <button
              type="button"
              className="page-btn"
              disabled={safePage >= totalPages}
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              aria-label="下一页"
              title="下一页"
            >
              <ChevronRight size={16} />
            </button>
            <label className="page-jump">
              <span>跳至</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageJumpValue}
                onChange={(event) => setPageJumpValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    handlePageJump(Number(pageJumpValue))
                  }
                }}
              />
            </label>
            <button type="button" className="secondary-btn mini-btn" onClick={() => handlePageJump(Number(pageJumpValue))}>GO</button>
          </div>
        </div>
      </section>

      <Dialog
        open={deleteConfirm.open}
        title="删除确认"
        onClose={() => setDeleteConfirm({ open: false, lead: null })}
        panelClassName="dialog-panel-sm confirm-dialog-panel"
        bodyClassName="confirm-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDeleteConfirm({ open: false, lead: null })}>取消</button>
            <button type="button" className="danger-btn" onClick={handleDeleteLead}>删除</button>
          </>
        )}
      >
        <div className="confirm-dialog-content">
          <div className="confirm-dialog-icon">
            <AlertTriangle size={28} />
          </div>
          <div className="confirm-dialog-title">确定删除此线索？</div>
          <div className="confirm-dialog-copy">
            删除后当前线索数据将无法找回，请谨慎操作。
            {deleteConfirm.open && deleteConfirm.lead ? ` 线索：${deleteConfirm.lead.company || deleteConfirm.lead.name || `#${deleteConfirm.lead.id}`}` : ''}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={createDialogOpen}
        title="新增线索"
        onClose={closeCreateDialog}
        panelClassName="lead-dialog-panel public-create-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={closeCreateDialog}>取消</button>
            <button type="button" className="primary-btn" onClick={submitCreateDialog} disabled={createSaving || createRequiredMissing}>
              {createSaving ? '处理中...' : createMode === 'manual' ? '确认新增' : `确认入库${recognizedLeads.length > 0 ? `（${recognizedLeads.length}条）` : ''}`}
            </button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-entry-mode-switch">
            <button type="button" className={`detail-tab ${createMode === 'manual' ? 'is-active' : ''}`} onClick={() => handleCreateModeChange('manual')}>手动填写</button>
            <button type="button" className={`detail-tab ${createMode === 'image' ? 'is-active' : ''}`} onClick={() => handleCreateModeChange('image')}>图片识别</button>
          </div>

          {createMode === 'manual' ? (
            <div className="lead-dialog-grid">
              <label className="field-block compact">
                <span className="field-label required">手机号</span>
                <input
                  value={createForm.phone}
                  onChange={(event) => updateCreateForm('phone', event.target.value.replace(/\D/g, '').slice(0, 11))}
                  placeholder="请输入手机号"
                />
                {createForm.phone && !/^\d{11}$/.test(createForm.phone) && <em className="field-error">请输入 11 位纯数字手机号</em>}
              </label>
              <label className="field-block compact">
                <span className="field-label">微信号</span>
                <input value={createForm.wechatId} onChange={(event) => updateCreateForm('wechatId', event.target.value)} placeholder="请输入微信号" />
              </label>
              <label className="field-block compact">
                <span className="field-label">联系人</span>
                <input value={createForm.name} onChange={(event) => updateCreateForm('name', event.target.value)} placeholder="请输入客户姓名" />
              </label>
              <label className="field-block compact">
                <span className="field-label">公司名称</span>
                <input value={createForm.company} onChange={(event) => updateCreateForm('company', event.target.value)} placeholder="请输入公司全称" />
              </label>
              <TaggableInputField
                label="获客平台"
                required
                value={createForm.acquisitionPlatform}
                options={acquisitionPlatformOptions}
                listId="public-lead-acquisition-platform"
                placeholder="请选择或输入获客平台"
                onChange={(value) => handleCreatePlatformChange(value)}
                onRegisterOption={(value) => registerCustomOption(value, setAcquisitionPlatformOptions)}
              />
              <TaggableInputField
                label="获客账号"
                value={createForm.acquisitionAccount}
                options={acquisitionAccountOptions}
                listId="public-lead-acquisition-account"
                placeholder="请选择或输入获客账号"
                onChange={(value) => updateCreateForm('acquisitionAccount', value)}
                onRegisterOption={(value) => registerCustomOption(value, setAcquisitionAccountOptions)}
              />
              <label className="field-block compact">
                <span className="field-label">线索跟进人</span>
                <select value={createForm.marketOwner} onChange={(event) => updateCreateForm('marketOwner', event.target.value)}>
                  <option value="">未指定</option>
                  {marketOwnerOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
              <label className="field-block compact">
                <span className="field-label">当前跟进状态</span>
                <select value={createForm.status} onChange={(event) => updateCreateForm('status', event.target.value as '' | FollowStatus)}>
                  <option value="">未设置</option>
                  {createStatusOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
              <TaggableInputField
                label="行业分类"
                value={createForm.industry}
                options={industryCreateOptions}
                listId="public-lead-industry"
                placeholder="请选择或输入行业分类"
                onChange={(value) => updateCreateForm('industry', value)}
                onRegisterOption={(value) => registerCustomOption(value, setIndustryCreateOptions)}
              />
              <label className="field-block compact full-span">
                <span className="field-label">细分需求场景</span>
                <textarea
                  value={createForm.scenario}
                  onChange={(event) => updateCreateForm('scenario', event.target.value)}
                  rows={3}
                  placeholder="请输入具体的用户使用场景"
                />
              </label>
              <label className="field-block compact full-span">
                <span className="field-label">跟进备注</span>
                <textarea
                  value={createForm.remark}
                  onChange={(event) => updateCreateForm('remark', event.target.value)}
                  rows={3}
                  placeholder="请输入跟进的具体情况"
                />
              </label>
            </div>
          ) : (
            <div className="lead-image-recognition-shell">
              <div className="lead-image-recognition-intro">
                <div>
                  <strong>图片识别录入</strong>
                  <p>支持多张图片上传，系统会识别联系人、手机号、公司名称等信息，确认后再入库。</p>
                </div>
                <span className={`count-tag ${recognitionStatus === 'recognized' ? 'count-tag-action' : ''}`}>状态：{getRecognitionStatusLabel(recognitionStatus)}</span>
              </div>
              <div className="lead-dialog-grid">
                <TaggableInputField
                  label="获客平台"
                  required
                  value={createForm.acquisitionPlatform}
                  options={acquisitionPlatformOptions}
                  listId="public-lead-image-acquisition-platform"
                  placeholder="请先填写获客平台"
                  onChange={(value) => handleCreatePlatformChange(value)}
                  onRegisterOption={(value) => registerCustomOption(value, setAcquisitionPlatformOptions)}
                />
                <TaggableInputField
                  label="获客账号"
                  value={createForm.acquisitionAccount}
                  options={acquisitionAccountOptions}
                  listId="public-lead-image-acquisition-account"
                  placeholder="可选填写获客账号"
                  onChange={(value) => updateCreateForm('acquisitionAccount', value)}
                  onRegisterOption={(value) => registerCustomOption(value, setAcquisitionAccountOptions)}
                />
                <label className="field-block compact full-span lead-image-upload-field">
                  <span className="field-label required">上传识别图片</span>
                  <div className="lead-image-upload-box">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => handleRecognitionImageUpload(event.target.files)}
                    />
                    <Upload size={18} />
                    <strong>点击上传图片</strong>
                    <span>支持多张图片上传，建议上传名片、聊天截图、客户资料截图。</span>
                  </div>
                  <div className="field-tip">图片上传后不会直接入库，识别结果需要你确认后才会创建线索。</div>
                </label>
              </div>
              {recognitionImages.length > 0 && (
                <div className="lead-image-preview-list">
                  {recognitionImages.map((image) => (
                    <div key={image.id} className="lead-image-preview-card">
                      <img src={image.previewUrl} alt={image.fileName} />
                      <div className="lead-image-preview-meta">
                        <span>{image.fileName}</span>
                        <button type="button" className="icon-btn ghost-btn" onClick={() => handleRecognitionImageRemove(image.id)} aria-label="删除图片">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="lead-image-recognition-actions">
                <button type="button" className="secondary-btn" onClick={resetRecognitionState}>清空图片</button>
                <button type="button" className="primary-btn" onClick={handleRecognizeImages} disabled={recognitionStatus === 'recognizing'}>
                  {recognitionStatus === 'recognizing' ? '识别中...' : '开始识别'}
                </button>
              </div>
              {recognitionError && <div className="field-error">{recognitionError}</div>}
              {recognizedLeads.length > 0 && (
                <div className="lead-recognition-result-list">
                  {recognizedLeads.map((draft, index) => (
                    <div key={draft.id} className="lead-recognition-result-card">
                      <div className="lead-recognition-result-header">
                        <div>
                          <strong>识别结果 {index + 1}</strong>
                          <span>{draft.sourceImageName}</span>
                        </div>
                        <button type="button" className="table-link danger" onClick={() => removeRecognizedLead(draft.id)}>删除</button>
                      </div>
                      <div className="lead-recognition-result-summary">{draft.recognitionSummary}</div>
                      <div className="lead-dialog-grid lead-recognition-grid">
                        <label className="field-block compact">
                          <span className="field-label">联系人</span>
                          <input value={draft.name} onChange={(event) => updateRecognizedLead(draft.id, 'name', event.target.value)} placeholder="请输入联系人" />
                        </label>
                        <label className="field-block compact">
                          <span className="field-label required">手机号</span>
                          <input value={draft.phone} onChange={(event) => updateRecognizedLead(draft.id, 'phone', event.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="请输入手机号" />
                          {draft.phone && !/^\d{11}$/.test(draft.phone) && <em className="field-error">请输入 11 位纯数字手机号</em>}
                        </label>
                        <label className="field-block compact">
                          <span className="field-label">微信号</span>
                          <input value={draft.wechatId} onChange={(event) => updateRecognizedLead(draft.id, 'wechatId', event.target.value)} placeholder="请输入微信号" />
                        </label>
                        <label className="field-block compact">
                          <span className="field-label">公司名称</span>
                          <input value={draft.company} onChange={(event) => updateRecognizedLead(draft.id, 'company', event.target.value)} placeholder="请输入公司名称" />
                        </label>
                        <label className="field-block compact">
                          <span className="field-label">获客账号</span>
                          <input value={draft.acquisitionAccount} onChange={(event) => updateRecognizedLead(draft.id, 'acquisitionAccount', event.target.value)} placeholder="请输入获客账号" />
                        </label>
                        <label className="field-block compact">
                          <span className="field-label">行业分类</span>
                          <input value={draft.industry} onChange={(event) => updateRecognizedLead(draft.id, 'industry', event.target.value)} placeholder="请输入行业分类" />
                        </label>
                        <label className="field-block compact">
                          <span className="field-label">线索跟进人</span>
                          <select value={draft.marketOwner} onChange={(event) => updateRecognizedLead(draft.id, 'marketOwner', event.target.value)}>
                            <option value="">未指定</option>
                            {marketOwnerOptions.map((option) => (
                              <option key={`${draft.id}-${option}`} value={option}>{option}</option>
                            ))}
                          </select>
                        </label>
                        <label className="field-block compact">
                          <span className="field-label">当前跟进状态</span>
                          <select value={draft.status} onChange={(event) => updateRecognizedLead(draft.id, 'status', event.target.value as '' | FollowStatus)}>
                            <option value="">未设置</option>
                            {createStatusOptions.map((option) => (
                              <option key={`${draft.id}-${option.value}`} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </label>
                        <label className="field-block compact full-span">
                          <span className="field-label">细分需求场景</span>
                          <textarea value={draft.scenario} onChange={(event) => updateRecognizedLead(draft.id, 'scenario', event.target.value)} rows={3} placeholder="请输入细分需求场景" />
                        </label>
                        <label className="field-block compact full-span">
                          <span className="field-label">跟进备注</span>
                          <textarea value={draft.remark} onChange={(event) => updateRecognizedLead(draft.id, 'remark', event.target.value)} rows={3} placeholder="请输入跟进备注" />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={createCloseConfirmOpen}
        title="退出确认"
        onClose={() => setCreateCloseConfirmOpen(false)}
        panelClassName="dialog-panel-sm confirm-dialog-panel"
        bodyClassName="confirm-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setCreateCloseConfirmOpen(false)}>取消</button>
            <button
              type="button"
              className="danger-btn"
              onClick={() => {
                setCreateCloseConfirmOpen(false)
                resetRecognitionState()
                setCreateDialogOpen(false)
                setCreateDialogDirty(false)
              }}
            >
              退出
            </button>
          </>
        )}
      >
        <div className="confirm-dialog-content">
          <div className="confirm-dialog-icon">
            <AlertTriangle size={28} />
          </div>
          <div className="confirm-dialog-title">内容未保存，确定退出？</div>
          <div className="confirm-dialog-copy">退出后，当前填写的所有内容将被丢弃且无法恢复。</div>
        </div>
      </Dialog>

      <Dialog
        open={claimConfirm.open}
        title={claimConfirm.mode === 'single' ? '确认领取线索' : '确认批量领取'}
        onClose={() => setClaimConfirm({ open: false, leadIds: [], mode: 'batch' })}
        overlayClassName="claim-confirm-overlay"
        panelClassName="confirm-dialog-panel claim-confirm-panel"
        bodyClassName="confirm-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setClaimConfirm({ open: false, leadIds: [], mode: 'batch' })}>取消</button>
            <button type="button" className="primary-btn" onClick={handleConfirmClaim}>确认领取</button>
          </>
        )}
      >
        <div className="confirm-dialog-content">
          <span className="confirm-dialog-icon claim-confirm-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <strong className="confirm-dialog-title">
            {claimConfirm.mode === 'single' ? '确认直接领取线索' : '确认批量直接领取线索'}
          </strong>
          <div className="confirm-dialog-copy">
            <p>
              {claimConfirm.mode === 'single'
                ? '确定领取此线索吗？领取后该线索会立即进入你的“我的线索”，并从公海移除。'
                : `确定领取已选 ${claimConfirm.leadIds.length} 条线索吗？领取后所选线索会立即进入你的“我的线索”，并从公海移除。`}
            </p>
          </div>
          <p className="claim-confirm-meta">
            {claimConfirm.mode === 'single'
              ? '单个线索仅允许一个人领取，若已被他人先领取则本次不会生效。'
              : '单个线索仅允许一个人领取，已被他人先领取的线索会自动跳过。'}
          </p>
        </div>
      </Dialog>

      <Dialog
        open={assignDialog.open}
        title="指派线索"
        onClose={() => setAssignDialog({ open: false, leadIds: [] })}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setAssignDialog({ open: false, leadIds: [] })}>取消</button>
            <button type="button" className="primary-btn" onClick={handleAssignConfirm}>确认指派</button>
          </>
        )}
      >
        <div className="lead-dialog-grid assign-dialog-grid">
          <label className="field-block">
            <span>分配给跟进人</span>
            <select value={assigneeName} onChange={(event) => setAssigneeName(event.target.value)}>
              {assigneeOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <div className="assign-dialog-copy full-span">
            当前将指派 {assignDialog.leadIds.length} 条线索公海，确认后会直接分配到所选跟进人名下。
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function TaggableInputField({
  label,
  required = false,
  value,
  options,
  listId,
  placeholder,
  onChange,
  onRegisterOption,
}: {
  label: string
  required?: boolean
  value: string
  options: string[]
  listId: string
  placeholder: string
  onChange: (value: string) => void
  onRegisterOption: (value: string) => void
}) {
  return (
    <label className="field-block compact">
      <span className={`field-label ${required ? 'required' : ''}`.trim()}>{label}</span>
      <input
        list={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => onRegisterOption(value)}
        placeholder={placeholder}
      />
      <datalist id={listId}>
        {options.map((option) => (
          <option key={`${listId}-${option}`} value={option} />
        ))}
      </datalist>
    </label>
  )
}

function escapeCell(value: string) {
  return value
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;')
}

function getRecognitionStatusLabel(status: RecognitionStatus) {
  if (status === 'recognizing') return '识别中'
  if (status === 'recognized') return '识别完成'
  if (status === 'failed') return '识别失败'
  return '待上传'
}

function buildPageList(totalPages: number, currentPage: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages] as const
  }

  if (currentPage >= totalPages - 3) {
    return [1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages] as const
  }

  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages] as const
}

function buildRecognizedLeadDraft(image: RecognitionImageItem, index: number, platform: string, owner: string): RecognizedLeadDraft {
  const seed = getStringSeed(`${image.fileName}-${index}`)
  const contactSeeds = ['张琳', '李媛', '王浩', '陈晨', '周岚', '赵宁']
  const companySeeds = ['星火', '远见', '启元', '云策', '明曜', '海纳']
  const industrySeeds = ['零售商超', '餐饮连锁', '服饰鞋帽', '医药健康', '3C 数码', '智能制造']
  const normalized = image.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  const contact = contactSeeds[seed % contactSeeds.length]
  const companyBase = normalized.replace(/\s+/g, '').slice(0, 8) || companySeeds[seed % companySeeds.length]
  const phone = `13${String(100000000 + (seed % 900000000)).padStart(9, '0')}`
  const industry = industrySeeds[seed % industrySeeds.length]

  return {
    id: `recognized-${image.id}`,
    sourceImageId: image.id,
    sourceImageName: image.fileName,
    recognitionSummary: `已从 ${image.fileName} 识别出联系人、手机号、公司名称等字段，请核对手机号与公司信息后入库。`,
    name: contact,
    phone,
    wechatId: `wx_${String(seed).slice(-6)}`,
    company: `${companyBase}科技`,
    acquisitionPlatform: platform,
    acquisitionAccount: `${platform}图片识别`,
    marketOwner: owner,
    status: 'ready_to_contact',
    industry,
    scenario: `来自${platform}图片识别，建议优先核对联系人身份与采购场景。`,
    remark: `识别来源：${image.fileName}`,
  }
}

function getStringSeed(value: string) {
  return value.split('').reduce((sum, char, index) => sum + char.charCodeAt(0) * (index + 1), 0)
}
