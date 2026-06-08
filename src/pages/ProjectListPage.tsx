import { useEffect, useMemo, useState } from 'react'
import { Download, Plus, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getProjectDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { ProjectItem, ProjectStatus } from '@/types/app'
import { formatCurrency } from '@/utils/opportunity'
import { getOpportunitySolutionName } from '@/utils/opportunity'
import { getProjectStatusText, projectStatusOptions } from '@/utils/project'

type DialogState =
  | { type: 'create' }
  | { type: 'edit', item: ProjectItem }
  | null

export default function ProjectListPage() {
  const navigate = useNavigate()
  const projects = useAppStore((state) => state.projects)
  const opportunities = useAppStore((state) => state.opportunities)
  const createProject = useAppStore((state) => state.createProject)
  const patchProject = useAppStore((state) => state.patchProject)
  const pushToast = useAppStore((state) => state.pushToast)

  const [statusFilter, setStatusFilter] = useState('')
  const [keyword, setKeyword] = useState('')
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')
  const [dialogState, setDialogState] = useState<DialogState>(null)
  const [projectName, setProjectName] = useState('')
  const [opportunityId, setOpportunityId] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>('initiating')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  useEffect(() => {
    document.title = '项目列表 - AI营销管理平台'
  }, [])

  const rows = useMemo(() => projects.filter((item) => {
    const statusMatched = !statusFilter || item.status === statusFilter
    const keywordMatched = !keyword.trim() || [
      item.name,
      item.customerName,
      item.opportunityName,
      item.ownerName,
    ].join('').includes(keyword.trim())
    const rangeMatched = (
      (!rangeStart || item.startDate >= rangeStart)
      && (!rangeEnd || item.endDate <= rangeEnd)
    )
    return statusMatched && keywordMatched && rangeMatched
  }), [projects, keyword, rangeEnd, rangeStart, statusFilter])

  const opportunityOptions = useMemo(
    () => opportunities.map((item) => ({
      id: item.id,
      label: `${item.customerName} / ${item.opportunityName}`,
      ownerName: item.ownerName,
      suggestedName: `${item.customerName}${getOpportunitySolutionName(item)}交付项目`,
    })),
    [opportunities],
  )

  const openCreateDialog = () => {
    setDialogState({ type: 'create' })
    setProjectName('')
    setOpportunityId(opportunityOptions[0]?.id || '')
    setOwnerName(opportunityOptions[0]?.ownerName || '')
    setProjectStatus('initiating')
    const today = new Date().toISOString().slice(0, 10)
    setStartDate(today)
    setEndDate(shiftDate(today, 45))
  }

  const openEditDialog = (item: ProjectItem) => {
    setDialogState({ type: 'edit', item })
    setProjectName(item.name)
    setOpportunityId(item.opportunityId)
    setOwnerName(item.ownerName)
    setProjectStatus(item.status)
    setStartDate(item.startDate)
    setEndDate(item.endDate)
  }

  const handleOpportunityChange = (value: string) => {
    setOpportunityId(value)
    const selected = opportunityOptions.find((item) => item.id === value)
    if (!selected) {
      return
    }
    setProjectName(selected.suggestedName)
    setOwnerName((prev) => prev || selected.ownerName)
  }

  const handleExport = () => {
    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的项目。')
      return
    }

    const headers = ['项目ID', '项目名称', '客户名称', '关联商机', '项目负责人', '项目状态', '开始时间', '结束时间']
    const html = `
      <table>
        <thead><tr>${headers.map((item) => `<th>${item}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows.map((item) => `<tr>
            <td>${escapeCell(item.id)}</td>
            <td>${escapeCell(item.name)}</td>
            <td>${escapeCell(item.customerName)}</td>
            <td>${escapeCell(item.opportunityName)}</td>
            <td>${escapeCell(item.ownerName)}</td>
            <td>${escapeCell(getProjectStatusText(item.status))}</td>
            <td>${escapeCell(item.startDate)}</td>
            <td>${escapeCell(item.endDate)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    `
    const blob = new Blob([`\ufeff${html}`], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `项目列表_${Date.now()}.xls`
    link.click()
    URL.revokeObjectURL(url)
    pushToast('success', `已导出 ${rows.length} 条项目数据。`)
  }

  const submitDialog = () => {
    if (!dialogState || !projectName.trim() || !opportunityId || !startDate || !endDate) {
      pushToast('warning', '请完整填写项目信息。')
      return
    }

    if (dialogState.type === 'create') {
      const result = createProject({
        name: projectName.trim(),
        opportunityId,
        ownerName: ownerName.trim(),
        status: projectStatus,
        startDate,
        endDate,
      })
      if (!result.created) {
        pushToast('warning', result.reason === 'duplicate' ? '当前商机下已存在同名项目。' : '未找到对应商机。')
        return
      }
      pushToast('success', '项目已创建。')
    }

    if (dialogState.type === 'edit') {
      patchProject(dialogState.item.id, {
        name: projectName.trim(),
        ownerName: ownerName.trim(),
        status: projectStatus,
        startDate,
        endDate,
      })
      pushToast('success', '项目已更新。')
    }

    setDialogState(null)
  }

  return (
    <div className="lead-page">
      <section className="toolbar-card">
        <div className="toolbar-filters">
          <label className="field-block product-filter-field">
            <span>项目状态</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">全部状态</option>
              {projectStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="field-block product-filter-field">
            <span>开始时间</span>
            <input type="date" value={rangeStart} onChange={(event) => setRangeStart(event.target.value)} />
          </label>

          <label className="field-block product-filter-field">
            <span>结束时间</span>
            <input type="date" value={rangeEnd} onChange={(event) => setRangeEnd(event.target.value)} />
          </label>

          <label className="search-box product-filter-field search-box-field">
            <span>关键词搜索</span>
            <div className="search-box-input-wrap">
              <Search size={16} />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="搜索项目名称/客户名称/关联商机"
              />
            </div>
          </label>
        </div>

        <div className="toolbar-action-row">
          <div className="toolbar-actions toolbar-actions-left">
            <button type="button" className="secondary-btn" onClick={() => {
              setStatusFilter('')
              setRangeStart('')
              setRangeEnd('')
              setKeyword('')
            }}
            >
              一键重置
            </button>
          </div>
          <div className="toolbar-actions toolbar-actions-right">
            <button type="button" className="primary-btn toolbar-solid-btn" onClick={openCreateDialog}>
              <Plus size={16} />
              <span>新增项目</span>
            </button>
            <button type="button" className="primary-btn toolbar-solid-btn" onClick={handleExport}>
              <Download size={16} />
              <span>批量导出</span>
            </button>
          </div>
        </div>
      </section>

      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>项目列表</h2>
            <span className="count-tag">共 {rows.length} 条</span>
          </div>
        </div>
        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>项目ID</th>
                <th>项目名称</th>
                <th>客户名称</th>
                <th>关联商机</th>
                <th>项目负责人</th>
                <th>项目状态</th>
                <th>开始时间</th>
                <th>结束时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <div className="table-empty">
                      <strong>暂无项目数据</strong>
                    </div>
                  </td>
                </tr>
              )}

              {rows.map((item) => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td className="cell-strong">{item.name}</td>
                  <td>{item.customerName}</td>
                  <td>{item.opportunityName}</td>
                  <td>{item.ownerName || '待分配'}</td>
                  <td><span className="status-badge status-following">{getProjectStatusText(item.status)}</span></td>
                  <td>{item.startDate}</td>
                  <td>{item.endDate}</td>
                  <td className="actions-col">
                    <button type="button" className="table-link" onClick={() => navigate(getProjectDetailRoute(item.id))}>详情</button>
                    <button type="button" className="table-link" onClick={() => openEditDialog(item)}>编辑</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={dialogState !== null}
        title={dialogState?.type === 'edit' ? '编辑项目' : '新增项目'}
        onClose={() => setDialogState(null)}
        panelClassName="lead-dialog-panel public-create-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogState(null)}>取消</button>
            <button type="button" className="primary-btn" onClick={submitDialog}>
              {dialogState?.type === 'edit' ? '保存项目' : '创建项目'}
            </button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
            <label className="field-block">
              <span className="field-label required">关联商机</span>
              <select value={opportunityId} onChange={(event) => handleOpportunityChange(event.target.value)} disabled={dialogState?.type === 'edit'}>
                <option value="">请选择关联商机</option>
                {opportunityOptions.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">项目名称</span>
              <input value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="请输入项目名称" />
            </label>
            <label className="field-block">
              <span className="field-label">项目负责人</span>
              <input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} placeholder="请输入负责人" />
            </label>
            <label className="field-block">
              <span className="field-label required">项目状态</span>
              <select value={projectStatus} onChange={(event) => setProjectStatus(event.target.value as ProjectStatus)}>
                {projectStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="field-block">
              <span className="field-label required">开始时间</span>
              <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </label>
            <label className="field-block">
              <span className="field-label required">结束时间</span>
              <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </label>
            {dialogState?.type === 'create' && opportunityId && (
              <div className="lead-dialog-inline-summary">
                {(() => {
                  const selected = opportunities.find((item) => item.id === opportunityId)
                  if (!selected) {
                    return null
                  }
                  return (
                    <>
                      <strong>客户：{selected.customerName}</strong>
                      <span>预计金额：{formatCurrency(selected.expectedAmount)}</span>
                    </>
                  )
                })()}
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function escapeCell(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function shiftDate(date: string, offsetDays: number) {
  const target = new Date(date)
  target.setDate(target.getDate() + offsetDays)
  return target.toISOString().slice(0, 10)
}
