import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Download, MoreVertical, RefreshCw, Search } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { MARKETING_MY_LEADS_ROUTE, getMarketingLeadDetailRoute, getOpportunityDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { FollowStatus, LeadItem, SortField, SortOrder } from '@/types/app'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'

const modalProductOptions = ['AngelBox', 'AngelBox Ultra', 'AngelGlass', 'AngelDisplay', 'AngelTablet', 'AngelPhone']
const modalChannelOptions = ['展会获客', '官网留资', '渠道转介绍', '企微私域', '销售自拓']
const modalPlatformOptions = ['抖音', '视频号', '小红书', '百度', '线下活动']
const modalIndustryOptions = ['零售商超', '餐饮连锁', '服饰鞋帽', '医药健康', '3C 数码']
const modalDataSourceOptions = ['人工录入', '企微会话', '官网表单', '活动导入']
const modalStatusOptions: Array<{ value: FollowStatus, label: string }> = [
  { value: 'wechat_added', label: '已加微信' },
  { value: 'ready_to_contact', label: '准备沟通' },
  { value: 'following', label: '跟进中' },
  { value: 'project_established', label: '已立项' },
  { value: 'closed', label: '关闭跟进' },
]
type LeadFormState = {
  name: string
  phone: string
  wechatId: string
  company: string
  firstContactDate: string
  productType: string
  acquisitionChannel: string
  trafficPlatform: string
  acquisitionAccount: string
  owner: string
  sharedUsers: string[]
  status: FollowStatus
  industry: string
  scenario: string
  remark: string
  rawChatProgress: string
  dataSource: string
}

type ConfirmDialogState =
  | { type: 'close' }
  | { type: 'delete', lead: LeadItem }
  | { type: 'abandon', lead: LeadItem }
  | null

const emptyForm: LeadFormState = {
  name: '',
  phone: '',
  wechatId: '',
  company: '',
  firstContactDate: '',
  productType: '',
  acquisitionChannel: '',
  trafficPlatform: '',
  acquisitionAccount: '',
  owner: '',
  sharedUsers: [],
  status: 'wechat_added',
  industry: '',
  scenario: '',
  remark: '',
  rawChatProgress: '',
  dataSource: '',
}

export default function MyLeadsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const isMarketingMyLeadsPage = location.pathname.startsWith(MARKETING_MY_LEADS_ROUTE)
  const itemLabel = isMarketingMyLeadsPage ? '线索' : '商机'
  const myItemsLabel = isMarketingMyLeadsPage ? '我的线索' : '我的商机'
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const leads = useAppStore((state) => state.leads)
  const createLead = useAppStore((state) => state.createLead)
  const updateLead = useAppStore((state) => state.updateLead)
  const deleteLead = useAppStore((state) => state.deleteLead)
  const submitLeadAbandonApplications = useAppStore((state) => state.submitLeadAbandonApplications)
  const flushLeadResearch = useAppStore((state) => state.flushLeadResearch)
  const pushToast = useAppStore((state) => state.pushToast)

  const [keyword, setKeyword] = useState('')
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortOrder, setSortOrder] = useState<SortOrder | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [selectAllPages, setSelectAllPages] = useState(false)
  const [actionMenuOpen, setActionMenuOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pageJumpValue, setPageJumpValue] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogDirty, setDialogDirty] = useState(false)
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null)
  const [formState, setFormState] = useState<LeadFormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null)

  useEffect(() => {
    document.title = isMarketingMyLeadsPage ? '我的线索 - AI营销管理平台' : '商机管理 - AI营销管理平台'
  }, [isMarketingMyLeadsPage])

  useEffect(() => {
    if (!isMarketingMyLeadsPage) {
      return undefined
    }

    flushLeadResearch()
    const timer = window.setInterval(() => {
      flushLeadResearch()
    }, 1200)

    return () => window.clearInterval(timer)
  }, [flushLeadResearch, isMarketingMyLeadsPage])


  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 520)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 180)
    return () => window.clearTimeout(timer)
  }, [keyword, page, pageSize, sortField, sortOrder])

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
    setSelectedIds([])
    setSelectAllPages(false)
  }, [keyword, page, pageSize, sortField, sortOrder])

  const filteredLeads = useMemo(() => {
    const next = leads.filter((item) => {
      const ownerMatched = !isMarketingMyLeadsPage || item.owner === (currentUser?.name || '')
      const keywordMatched = !keyword.trim() || [
        item.name,
        item.phone,
        item.wechatId,
        item.company,
        item.productType,
        item.acquisitionChannel,
        item.owner,
      ].join('').includes(keyword.trim())
      return ownerMatched && keywordMatched
    })

    return [...next].sort((left, right) => {
      if (!sortField || !sortOrder) {
        return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
      }

      if (sortField === 'updatedAt') {
        const delta = new Date(left.updatedAt).getTime() - new Date(right.updatedAt).getTime()
        return sortOrder === 'asc' ? delta : -delta
      }

      const delta = left.name.localeCompare(right.name, 'zh-CN')
      return sortOrder === 'asc' ? delta : -delta
    })
  }, [currentUser?.name, isMarketingMyLeadsPage, keyword, leads, sortField, sortOrder])

  const isDefaultScreenshotState = !keyword.trim() && !sortField && !sortOrder

  const totalCount = filteredLeads.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const currentPageLeads = isDefaultScreenshotState
    ? filteredLeads.slice(0, 3)
    : filteredLeads.slice(startIndex, startIndex + pageSize)
  const allCurrentSelected = currentPageLeads.length > 0 && currentPageLeads.every((item) => selectedIds.includes(item.id))
  const requiredMissing = !/^\d{11}$/.test(formState.phone.trim())
    || !formState.acquisitionChannel
    || !formState.status
    || !formState.dataSource

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  const triggerLoading = (callback: () => void) => {
    setLoading(true)
    callback()
  }

  const toggleSort = (field: SortField) => {
    triggerLoading(() => {
      if (sortField !== field) {
        setSortField(field)
        setSortOrder('asc')
        return
      }

      if (sortOrder === 'asc') {
        setSortOrder('desc')
        return
      }

      setSortField(null)
      setSortOrder(null)
    })
  }

  const handlePageJump = (value: number) => {
    if (!value || value < 1 || value > totalPages) {
      pushToast('error', `请输入 1 到 ${totalPages} 之间的页码。`)
      return
    }
    triggerLoading(() => setPage(value))
  }

  const handleCheckCurrentPage = (checked: boolean) => {
    setSelectAllPages(false)
    if (!checked) {
      setSelectedIds([])
      return
    }
    setSelectedIds(currentPageLeads.map((item) => item.id))
  }

  const handleCheckRow = (leadId: number, checked: boolean) => {
    setSelectAllPages(false)
    setSelectedIds((prev) => checked ? [...new Set([...prev, leadId])] : prev.filter((id) => id !== leadId))
  }

  const handleSelectAllPages = () => {
    setSelectAllPages(true)
    setSelectedIds(filteredLeads.map((item) => item.id))
    pushToast('success', `已选中全部 ${filteredLeads.length} 条数据。`)
  }

  const closeDialog = () => {
    if (dialogDirty) {
      setConfirmDialog({ type: 'close' })
      return
    }
    setDialogOpen(false)
    setDialogDirty(false)
    setEditingLead(null)
  }

  const submitDialog = () => {
    if (requiredMissing) {
      pushToast('error', '请填写完整必填项并检查手机号格式。')
      return
    }

    if (!currentUser) {
      return
    }

    setSaving(true)
    window.setTimeout(() => {
      const payload = {
        name: formState.name.trim(),
        phone: formState.phone.trim(),
        wechatId: formState.wechatId.trim(),
        company: formState.company.trim() || '未填写公司',
        firstContactDate: formState.firstContactDate,
        productType: formState.productType,
        acquisitionChannel: formState.acquisitionChannel,
        trafficPlatform: formState.trafficPlatform,
        acquisitionAccount: formState.acquisitionAccount.trim(),
        owner: formState.owner,
        sharedUsers: formState.sharedUsers,
        status: formState.status,
        industry: formState.industry,
        scenario: formState.scenario.trim(),
        remark: formState.remark.trim(),
        rawChatProgress: formState.rawChatProgress.trim(),
        dataSource: formState.dataSource,
        aiSuggestion: editingLead?.aiSuggestion ?? '建议优先确认客户预算和决策人，再结合场景给出针对性方案。',
        closeReason: formState.status === 'closed' ? (editingLead?.closeReason ?? `当前${itemLabel}已关闭跟进。`) : '',
        closedAt: formState.status === 'closed' ? (editingLead?.closedAt ?? new Date(SERVER_NOW).toISOString()) : '',
        lastSyncedAt: editingLead?.lastSyncedAt ?? new Date(SERVER_NOW).toISOString(),
        researchStatus: editingLead?.researchStatus ?? 'idle',
        researchRequestedAt: editingLead?.researchRequestedAt ?? '',
        researchCompletedAt: editingLead?.researchCompletedAt ?? '',
        researchReport: editingLead?.researchReport ?? null,
        nurtureStatus: editingLead?.nurtureStatus ?? 'disabled',
        nurtureStartedAt: editingLead?.nurtureStartedAt ?? '',
        nurtureStoppedAt: editingLead?.nurtureStoppedAt ?? '',
        nurtureDailyReports: editingLead?.nurtureDailyReports ?? [],
        followRecords: editingLead?.followRecords ?? [],
      }

      if (editingLead) {
        updateLead(editingLead.id, payload)
        pushToast('success', `${itemLabel}已更新。`)
      } else {
        createLead(payload)
        pushToast('success', `${itemLabel}已新建。`)
      }

      setSaving(false)
      setDialogOpen(false)
      setDialogDirty(false)
      setEditingLead(null)
      setPage(1)
    }, 700)
  }

  const handleExport = () => {
    const exportRows = selectedIds.length > 0
      ? filteredLeads.filter((item) => selectedIds.includes(item.id))
      : currentPageLeads

    if (exportRows.length === 0) {
      pushToast('warning', `当前没有可导出的${itemLabel}数据。`)
      return
    }

    setExporting(true)
    window.setTimeout(() => {
      setExporting(false)
      downloadLeadExcel(exportRows, itemLabel)
      pushToast('success', `已导出 ${exportRows.length} 条${itemLabel}数据。`)
    }, 800)
  }

  const handleToolbarReset = () => {
    triggerLoading(() => {
      setKeyword('')
      setPage(1)
    })
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header public-lead-table-header">
          <div className="title-row public-lead-title-row">
            <div className="public-lead-title-main">
              <h2>{`${itemLabel}列表`}</h2>
              <span className="count-tag">共 {totalCount} 条</span>
            </div>
            <div className="toolbar-actions toolbar-actions-right public-lead-header-actions">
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
                    <button type="button" className="dropdown-link" onClick={handleExport} disabled={exporting}>
                      <Download size={16} />
                      <span>{exporting ? '处理中...' : '导出当前筛选结果'}</span>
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
                  value={keyword}
                  onChange={(event) => triggerLoading(() => {
                    setKeyword(event.target.value)
                    setPage(1)
                  })}
                  placeholder="搜索姓名/电话/公司"
                />
              </div>
            </label>
            <button
              type="button"
              className="icon-btn"
              onClick={handleToolbarReset}
              aria-label="一键重置"
              title="一键重置"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {allCurrentSelected && (
          <div className="selection-bar">
            <span>{selectAllPages ? `已选中全部 ${totalCount} 条数据` : `已选中当前页 ${currentPageLeads.length} 条数据`}</span>
            {!selectAllPages && totalCount > currentPageLeads.length && (
              <button type="button" onClick={handleSelectAllPages}>全选所有页</button>
            )}
          </div>
        )}

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th className="checkbox-col">
                  <input className="table-checkbox" type="checkbox" checked={allCurrentSelected} onChange={(event) => handleCheckCurrentPage(event.target.checked)} />
                </th>
                <th>
                  <button type="button" className={`sort-trigger ${sortField === 'name' ? 'active' : ''}`} onClick={() => toggleSort('name')}>
                    姓名 {sortField === 'name' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                  </button>
                </th>
                <th>联系方式</th>
                <th>公司名称</th>
                <th>跟进状态</th>
                {isDirectorTestView && <th>线索跟进人</th>}
                {isMarketingMyLeadsPage && <th>线索等级</th>}
                <th>
                  <button type="button" className={`sort-trigger ${sortField === 'updatedAt' ? 'active' : ''}`} onClick={() => toggleSort('updatedAt')}>
                    最后更新 {sortField === 'updatedAt' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                  </button>
                </th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 6 }).map((_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td className="checkbox-col"><div className="skeleton skeleton-xs" /></td>
                  <td><div className="skeleton skeleton-md" /></td>
                  <td><div className="skeleton skeleton-lg" /></td>
                  <td><div className="skeleton skeleton-lg" /></td>
                  <td><div className="skeleton skeleton-pill" /></td>
                  {isDirectorTestView && <td><div className="skeleton skeleton-md" /></td>}
                  {isMarketingMyLeadsPage && <td><div className="skeleton skeleton-pill" /></td>}
                  <td><div className="skeleton skeleton-lg" /></td>
                  <td><div className="skeleton skeleton-lg align-right" /></td>
                </tr>
              ))}

              {!loading && currentPageLeads.length === 0 && (
                <tr>
                  <td colSpan={7 + (isDirectorTestView ? 1 : 0) + (isMarketingMyLeadsPage ? 1 : 0)}>
                    <div className="table-empty">
                      <strong>暂无符合条件的数据</strong>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && currentPageLeads.map((lead) => (
                <tr key={lead.id}>
                  <td className="checkbox-col">
                    <input
                      className="table-checkbox"
                      type="checkbox"
                      checked={selectedIds.includes(lead.id)}
                      onChange={(event) => handleCheckRow(lead.id, event.target.checked)}
                    />
                  </td>
                  <td className="cell-strong">{lead.name || '未填写'}</td>
                  <td>{lead.phone}</td>
                  <td>{lead.company}</td>
                  <td><span className={`status-badge status-${lead.status}`}>{getStatusText(lead.status)}</span></td>
                  {isDirectorTestView && <td>{lead.owner || '未分配'}</td>}
                  {isMarketingMyLeadsPage && (
                    <td>
                      <span className={lead.level ? `level-badge level-${lead.level.toLowerCase()}` : 'level-badge'}>
                        {lead.level || '未填写'}
                      </span>
                    </td>
                  )}
                  <td className={isStaleLead(lead.updatedAt) ? 'cell-stale' : ''}>{formatServerTimestamp(lead.updatedAt, SERVER_NOW)}</td>
                  <td className="actions-col">
                    <button type="button" className="table-link" onClick={() => navigate(isMarketingMyLeadsPage ? getMarketingLeadDetailRoute(lead.id) : getOpportunityDetailRoute(lead.id))}>详情</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          <div className="page-size-picker">
            <span>每页显示</span>
            <select value={pageSize} onChange={(event) => triggerLoading(() => {
              setPageSize(Number(event.target.value))
              setPage(1)
            })}>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>条</span>
          </div>

          <div className="pagination-bar">
            <button type="button" className="page-btn" disabled={safePage <= 1} onClick={() => triggerLoading(() => setPage((value) => Math.max(1, value - 1)))}>
              <ChevronLeft size={16} />
            </button>

            {buildPageList(totalPages, safePage).map((item, index) => item === 'ellipsis' ? (
              <span key={`ellipsis-${index}`} className="page-ellipsis">...</span>
            ) : (
              <button key={item} type="button" className={`page-btn ${item === safePage ? 'active' : ''}`} onClick={() => triggerLoading(() => setPage(item))}>
                {item}
              </button>
            ))}

            <button type="button" className="page-btn" disabled={safePage >= totalPages} onClick={() => triggerLoading(() => setPage((value) => Math.min(totalPages, value + 1)))}>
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
        open={dialogOpen}
        title={editingLead ? `编辑${itemLabel}` : `新增${itemLabel}`}
        onClose={closeDialog}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={closeDialog}>取消</button>
            <button type="button" className="primary-btn" onClick={submitDialog} disabled={saving || requiredMissing}>{saving ? '处理中...' : '确定'}</button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
          <label className="field-block compact">
            <span className="field-label required">手机号</span>
            <input value={formState.phone} onChange={(event) => updateForm(setFormState, setDialogDirty, 'phone', event.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="请输入手机号" />
            {formState.phone && !/^\d{11}$/.test(formState.phone) && <em className="field-error">请输入 11 位纯数字手机号</em>}
          </label>
          <label className="field-block compact">
            <span className="field-label">联系人</span>
            <input value={formState.name} onChange={(event) => updateForm(setFormState, setDialogDirty, 'name', event.target.value)} placeholder="请输入客户姓名" />
          </label>
          <label className="field-block compact">
            <span className="field-label">微信号</span>
            <input value={formState.wechatId} onChange={(event) => updateForm(setFormState, setDialogDirty, 'wechatId', event.target.value)} placeholder="请输入微信号" />
          </label>
          <label className="field-block compact">
            <span className="field-label">公司名称</span>
            <input value={formState.company} onChange={(event) => updateForm(setFormState, setDialogDirty, 'company', event.target.value)} placeholder="请输入公司全称" />
          </label>
          <label className="field-block compact">
            <span className="field-label">首次建联日期</span>
            <input type="date" value={formState.firstContactDate} onChange={(event) => updateForm(setFormState, setDialogDirty, 'firstContactDate', event.target.value)} />
          </label>
          <label className="field-block compact">
            <span className="field-label">产品类型</span>
            <select value={formState.productType} onChange={(event) => updateForm(setFormState, setDialogDirty, 'productType', event.target.value)}>
              <option value="">请选择</option>
              {modalProductOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label className="field-block compact">
            <span className="field-label required">获客渠道</span>
            <select value={formState.acquisitionChannel} onChange={(event) => updateForm(setFormState, setDialogDirty, 'acquisitionChannel', event.target.value)}>
              <option value="">请选择</option>
              {modalChannelOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label className="field-block compact">
            <span className="field-label">获客平台</span>
            <select value={formState.trafficPlatform} onChange={(event) => updateForm(setFormState, setDialogDirty, 'trafficPlatform', event.target.value)}>
              <option value="">请选择</option>
              {modalPlatformOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label className="field-block compact">
            <span className="field-label">获客账号</span>
            <input value={formState.acquisitionAccount} onChange={(event) => updateForm(setFormState, setDialogDirty, 'acquisitionAccount', event.target.value)} placeholder="请输入获客账号" />
          </label>
          <label className="field-block compact">
            <span className="field-label required">当前跟进状态</span>
            <select value={formState.status} onChange={(event) => updateForm(setFormState, setDialogDirty, 'status', event.target.value as FollowStatus)}>
              {modalStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="field-block compact">
            <span className="field-label">行业分类</span>
            <select value={formState.industry} onChange={(event) => updateForm(setFormState, setDialogDirty, 'industry', event.target.value)}>
              <option value="">请选择</option>
              {modalIndustryOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label className="field-block compact">
            <span className="field-label required">数据来源</span>
            <select value={formState.dataSource} onChange={(event) => updateForm(setFormState, setDialogDirty, 'dataSource', event.target.value)}>
              <option value="">请选择</option>
              {modalDataSourceOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label className="field-block compact full-span">
            <span className="field-label">细分需求场景</span>
            <textarea value={formState.scenario} onChange={(event) => updateForm(setFormState, setDialogDirty, 'scenario', event.target.value)} rows={3} placeholder="请输入具体的用户使用场景" />
          </label>
          <label className="field-block compact full-span">
            <span className="field-label">跟进备注</span>
            <textarea value={formState.remark} onChange={(event) => updateForm(setFormState, setDialogDirty, 'remark', event.target.value)} rows={3} placeholder="请输入跟进的具体情况" />
          </label>
          <label className="field-block compact full-span">
            <span className="field-label">原始聊天进展（支持截图/音频/文本）</span>
            <div className="raw-progress-box">
              <div className="raw-progress-hint">
                <span className="raw-progress-badge">AI 自动抓取</span>
                <span className="raw-progress-separator" />
                <span className="raw-progress-text">人工补充</span>
              </div>
              <textarea
                value={formState.rawChatProgress}
                onChange={(event) => updateForm(setFormState, setDialogDirty, 'rawChatProgress', event.target.value)}
                rows={3}
                placeholder="支持录入会话截图说明、文本摘要或音频转写内容"
              />
            </div>
          </label>
        </div>
        </div>
      </Dialog>

      <Dialog
        open={confirmDialog !== null}
        title={confirmDialog?.type === 'delete' ? '删除确认' : confirmDialog?.type === 'abandon' ? '放弃确认' : '退出确认'}
        onClose={() => setConfirmDialog(null)}
        panelClassName="dialog-panel-sm confirm-dialog-panel"
        bodyClassName="confirm-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setConfirmDialog(null)}>取消</button>
            <button
              type="button"
              className="danger-btn"
              onClick={() => {
                if (confirmDialog?.type === 'close') {
                  setConfirmDialog(null)
                  setDialogOpen(false)
                  setDialogDirty(false)
                  setEditingLead(null)
                  return
                }

                if (confirmDialog?.type === 'delete') {
                  deleteLead(confirmDialog.lead.id)
                  pushToast('success', `${itemLabel}已删除。`)
                  setConfirmDialog(null)
                  return
                }

                if (confirmDialog?.type === 'abandon') {
                  const result = submitLeadAbandonApplications([confirmDialog.lead.id], currentUser?.name || '当前用户')
                  if (result.createdCount === 0) {
                    pushToast('warning', `该${itemLabel}已存在待审批申请，暂不能重复提交。`)
                  } else {
                    pushToast('success', '放弃申请已提交，待销售总监审批后回流公海。')
                  }
                  setConfirmDialog(null)
                }
              }}
            >
              {confirmDialog?.type === 'delete' ? '删除' : confirmDialog?.type === 'abandon' ? '确认放弃' : '退出'}
            </button>
          </>
        )}
      >
        <div className="confirm-dialog-content">
          <div className="confirm-dialog-icon">
            <AlertTriangle size={28} />
          </div>
          <div className="confirm-dialog-title">
            {confirmDialog?.type === 'delete'
              ? `确定删除此${itemLabel}？`
              : confirmDialog?.type === 'abandon'
                ? `确定放弃此${itemLabel}？`
                : '内容未保存，确定退出？'}
          </div>
          <div className="confirm-dialog-copy">
            {confirmDialog?.type === 'delete'
              ? `删除后当前${itemLabel}数据将无法找回，请谨慎操作。`
              : confirmDialog?.type === 'abandon'
                ? `提交后需销售总监审批，通过后该${itemLabel}将从${myItemsLabel}流入公海。`
                : '退出后，当前填写的所有内容将被丢弃且无法恢复。'}
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function getStatusText(status: LeadItem['status']) {
  return {
    wechat_added: '已加微信',
    ready_to_contact: '准备沟通',
    following: '跟进中',
    project_established: '已立项',
    closed: '关闭跟进',
  }[status]
}

function updateForm(
  setFormState: Dispatch<SetStateAction<LeadFormState>>,
  setDirty: Dispatch<SetStateAction<boolean>>,
  field: keyof LeadFormState,
  value: string | string[],
) {
  setFormState((prev) => ({ ...prev, [field]: value }))
  setDirty(true)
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

function isStaleLead(updatedAt: string) {
  const diff = new Date(SERVER_NOW).getTime() - new Date(updatedAt).getTime()
  return diff > 7 * 24 * 60 * 60 * 1000
}

function downloadLeadExcel(rows: LeadItem[], itemLabel: string) {
  const columns: Array<{ title: string, value: (row: LeadItem) => string }> = [
    { title: '联系人', value: (row) => row.name || '未填写' },
    { title: '手机号', value: (row) => row.phone },
    { title: '微信号', value: (row) => row.wechatId || '' },
    { title: '公司名称', value: (row) => row.company },
    { title: '首次建联日期', value: (row) => row.firstContactDate || '' },
    { title: '产品类型', value: (row) => row.productType },
    { title: '获客渠道', value: (row) => row.acquisitionChannel },
    { title: '获客平台', value: (row) => row.trafficPlatform },
    { title: '获客账号', value: (row) => row.acquisitionAccount },
    { title: '对接人', value: (row) => row.owner },
    { title: '共享人', value: (row) => row.sharedUsers.join('、') },
    { title: '当前跟进状态', value: (row) => getStatusText(row.status) },
    { title: '行业分类', value: (row) => row.industry },
    { title: '细分需求场景', value: (row) => row.scenario },
    { title: '跟进备注', value: (row) => row.remark },
    { title: '原始聊天进展', value: (row) => row.rawChatProgress },
    { title: '数据来源', value: (row) => row.dataSource },
    { title: '最后跟进时间', value: (row) => formatServerTimestamp(row.updatedAt, SERVER_NOW) },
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
  link.download = `${itemLabel}导出_${Date.now()}.xls`
  link.click()
  URL.revokeObjectURL(url)
}

function escapeCell(value: string) {
  return value
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;')
}
