import { useEffect, useMemo, useState } from 'react'
import { ArrowRightLeft, Download, History, MoreVertical, Plus, RefreshCw, Search, Send } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getMarketingCustomerDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { LeadItem } from '@/types/app'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'
import {
  getCustomerOpportunityCount,
  getCustomerStatusText,
  mapCustomerStatusToLeadStatus,
  mapLeadStatusToCustomerStatus,
} from '@/utils/customer'

type DialogMode = 'transfer'

const salesCandidates = ['陈晓彤', '李泽楷', '王敏', '赵启航']

export default function CustomerListPage() {
  const navigate = useNavigate()
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const toggleDirectorTestView = useAppStore((state) => state.toggleDirectorTestView)
  const assignCustomers = useAppStore((state) => state.assignCustomers)
  const returnCustomersToLeads = useAppStore((state) => state.returnCustomersToLeads)
  const syncLeadsToCustomers = useAppStore((state) => state.syncLeadsToCustomers)
  const pushToast = useAppStore((state) => state.pushToast)

  const [keyword, setKeyword] = useState('')
  const [actionMenuOpen, setActionMenuOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [syncDialogOpen, setSyncDialogOpen] = useState(false)
  const [syncKeyword, setSyncKeyword] = useState('')
  const [selectedSyncLeadIds, setSelectedSyncLeadIds] = useState<number[]>([])
  const [selectedSyncFollowRecordIdsByLead, setSelectedSyncFollowRecordIdsByLead] = useState<Record<number, string[]>>({})
  const [expandedSyncLeadIds, setExpandedSyncLeadIds] = useState<number[]>([])
  const [claimDialogIds, setClaimDialogIds] = useState<number[]>([])
  const [assignDialogIds, setAssignDialogIds] = useState<number[]>([])
  const [assignOwner, setAssignOwner] = useState('')
  const [returnDialogCustomer, setReturnDialogCustomer] = useState<LeadItem | null>(null)
  const [dialogMode, setDialogMode] = useState<DialogMode | null>(null)
  const [activeCustomer, setActiveCustomer] = useState<LeadItem | null>(null)
  const [transferOwner, setTransferOwner] = useState('')

  useEffect(() => {
    document.title = '客户公海 - AI营销管理平台'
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

  const ownerOptions = useMemo(() => {
    const owners = new Set([
      ...salesCandidates,
      currentUser?.name ?? '',
      ...leads.map((item) => item.owner),
      ...leads.map((item) => item.customerOwnerName || ''),
    ])
    return Array.from(owners).filter(Boolean)
  }, [currentUser?.name, leads])

  const filteredCustomers = useMemo(() => {
    const customerIdSet = new Set(customerLeadIds)

    return leads.filter((item) => {
      if (!customerIdSet.has(item.id)) {
        return false
      }
      if ((item.customerBelongStatus || 'unassigned') === 'assigned') {
        return false
      }
      const customerStatus = mapLeadStatusToCustomerStatus(item.status)
      const keywordMatched = !keyword.trim() || [
        `${item.id}`,
        item.company,
        item.name,
        item.phone,
        item.owner,
      ].join(' ').toLowerCase().includes(keyword.trim().toLowerCase())
      return keywordMatched && !!customerStatus
    }).sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
  }, [customerLeadIds, keyword, leads])

  const syncableLeads = useMemo(() => {
    const currentName = currentUser?.name ?? ''
    const customerIdSet = new Set(customerLeadIds)
    const keyword = syncKeyword.trim().toLowerCase()

    return leads
      .filter((item) => {
        const isFollower = !!currentName && (item.owner === currentName || item.sharedUsers.includes(currentName))
        if (!isFollower) {
          return false
        }

        if (customerIdSet.has(item.id)) {
          return false
        }

        if (!keyword) {
          return true
        }

        return [
          `${item.id}`,
          item.company,
          item.name,
          item.phone,
          item.owner,
        ].join(' ').toLowerCase().includes(keyword)
      })
      .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
  }, [currentUser?.name, customerLeadIds, leads, syncKeyword])

  useEffect(() => {
    if (!syncDialogOpen) {
      return
    }

    setSelectedSyncFollowRecordIdsByLead((prev) => {
      const next = { ...prev }
      syncableLeads.forEach((lead) => {
        if (!Object.prototype.hasOwnProperty.call(next, lead.id)) {
          next[lead.id] = lead.followRecords.map((record) => record.id)
        }
      })
      return next
    })
  }, [syncDialogOpen, syncableLeads])

  const allSelected = filteredCustomers.length > 0 && filteredCustomers.every((item) => selectedIds.includes(item.id))
  const openCreateDialog = () => {
    setSyncDialogOpen(true)
    setSyncKeyword('')
    setSelectedSyncLeadIds([])
    setSelectedSyncFollowRecordIdsByLead({})
    setExpandedSyncLeadIds([])
  }

  const openTransferDialog = (customer: LeadItem) => {
    setDialogMode('transfer')
    setActiveCustomer(customer)
    setTransferOwner(customer.customerOwnerName || ownerOptions[0] || '')
  }

  const handleTransferSubmit = () => {
    if (!activeCustomer || !transferOwner) {
      pushToast('warning', '请选择转派销售。')
      return
    }
    assignCustomers([activeCustomer.id], transferOwner, currentUser?.name || '销售总监')
    pushToast('success', '客户已完成转派。')
    setDialogMode(null)
    setActiveCustomer(null)
  }

  const handleExport = () => {
    const rows = filteredCustomers.filter((item) => selectedIds.length === 0 || selectedIds.includes(item.id))
    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的客户数据。')
      return
    }
    downloadCustomerExcel(rows)
    pushToast('success', `已导出 ${rows.length} 条客户数据。`)
  }

  const handleReset = () => {
    setKeyword('')
    setSelectedIds([])
  }

  const handleSyncSelected = (leadIds: number[]) => {
    if (leadIds.length === 0) {
      pushToast('warning', '请先选择需要同步的线索。')
      return
    }

    const followRecordSelections = Object.fromEntries(
      leadIds.map((leadId) => [leadId, selectedSyncFollowRecordIdsByLead[leadId] || []]),
    ) as Record<number, string[]>
    const result = syncLeadsToCustomers(leadIds, followRecordSelections)
    if (result.syncedCount === 0) {
      pushToast('warning', '所选线索已全部同步到客户库。')
      return
    }

    pushToast('success', `已同步 ${result.syncedCount} 条线索到客户库，客户信息将自动沿用线索信息。`)
    setSelectedSyncLeadIds([])
    setSelectedSyncFollowRecordIdsByLead({})
    setSyncDialogOpen(false)
  }

  const toggleSyncLeadHistory = (leadId: number) => {
    setExpandedSyncLeadIds((prev) => prev.includes(leadId) ? prev.filter((item) => item !== leadId) : [...prev, leadId])
  }

  const openClaimDialog = (ids: number[]) => {
    if (ids.length === 0) {
      pushToast('warning', '请先选择需要申请的客户。')
      return
    }
    setClaimDialogIds(ids)
  }

  const openAssignDialog = (ids: number[]) => {
    if (ids.length === 0) {
      pushToast('warning', '请先选择需要指派的客户。')
      return
    }
    setAssignDialogIds(ids)
    setAssignOwner(ownerOptions[0] || currentUser?.name || '')
  }

  const openReturnDialog = (customer: LeadItem) => {
    setReturnDialogCustomer(customer)
  }

  const handleBatchAction = () => {
    if (isDirectorTestView) {
      openAssignDialog(selectedIds)
      return
    }

    const applicableIds = selectedIds.filter((id) => {
      const customer = filteredCustomers.find((item) => item.id === id)
      return customer && (customer.customerBelongStatus || 'unassigned') !== 'assigned'
    })
    openClaimDialog(applicableIds)
  }

  const handleClaimSubmit = () => {
    if (claimDialogIds.length === 0) {
      pushToast('warning', '请先选择需要申请的客户。')
      return
    }

    const nextOwner = currentUser?.name || '当前用户'
    const applicableIds = claimDialogIds.filter((id) => {
      const customer = filteredCustomers.find((item) => item.id === id)
      return customer && (customer.customerBelongStatus || 'unassigned') !== 'assigned'
    })
    if (applicableIds.length === 0) {
      pushToast('warning', '所选客户已归属到私域，暂不能重复申请。')
      return
    }

    assignCustomers(applicableIds, nextOwner, nextOwner)
    pushToast('success', `已确认 ${applicableIds.length} 条客户申请，客户已进入你的“我的客户”。`)
    setClaimDialogIds([])
    setSelectedIds([])
  }

  const handleAssignConfirm = () => {
    if (assignDialogIds.length === 0 || !assignOwner) {
      pushToast('warning', '请选择待指派客户和目标销售。')
      return
    }

    assignCustomers(assignDialogIds, assignOwner, currentUser?.name || '销售总监')
    pushToast('success', `已将 ${assignDialogIds.length} 位客户指派给 ${assignOwner}。`)
    setAssignDialogIds([])
    setSelectedIds([])
  }

  const handleReturnConfirm = () => {
    if (!returnDialogCustomer) {
      return
    }

    const result = returnCustomersToLeads([returnDialogCustomer.id], currentUser?.name || '销售总监')
    if (result.returnedCount === 0) {
      pushToast('warning', '当前客户未能退回，请稍后重试。')
      return
    }

    pushToast('success', '客户已退回至线索，挂载商机已自动删除。')
    setReturnDialogCustomer(null)
    setSelectedIds((prev) => prev.filter((id) => id !== returnDialogCustomer.id))
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header public-lead-table-header">
          <div className="title-row public-lead-title-row">
            <div className="public-lead-title-main">
              <h2>客户公海</h2>
              <button type="button" className="count-tag count-tag-action" onClick={toggleDirectorTestView}>
                当前用户：{currentUser?.name || '未登录'} {isDirectorTestView ? '· 销售总监视角' : '· 点击切换销售总监视角'}
              </button>
              <span className="count-tag">共 {filteredCustomers.length} 条</span>
            </div>
            <div className="toolbar-actions toolbar-actions-right public-lead-header-actions">
              <button type="button" className="primary-btn toolbar-solid-btn" onClick={openCreateDialog}>
                <Plus size={16} />
                <span>新增客户</span>
              </button>
              <button type="button" className="primary-btn toolbar-solid-btn" onClick={handleBatchAction}>
                <Send size={16} />
                <span>{isDirectorTestView ? '批量指派' : '批量申请'}</span>
              </button>
              <div className="public-lead-menu">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="批量导出"
                  title="批量导出"
                  onClick={() => setActionMenuOpen((prev) => !prev)}
                >
                  <MoreVertical size={16} />
                </button>
                {actionMenuOpen && (
                  <div className="public-lead-menu-panel">
                    <button
                      type="button"
                      className="dropdown-link"
                      onClick={() => {
                        setActionMenuOpen(false)
                        handleExport()
                      }}
                    >
                      <Download size={16} />
                      <span>批量导出</span>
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
                <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索客户ID/名称/联系人/手机号" />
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
                  <input
                    className="table-checkbox"
                    type="checkbox"
                    checked={allSelected}
                    onChange={(event) => {
                      setSelectedIds(event.target.checked ? filteredCustomers.map((item) => item.id) : [])
                    }}
                  />
                </th>
                <th>客户ID</th>
                <th>客户名称</th>
                <th>联系人</th>
                <th>手机号</th>
                <th>已挂载商机</th>
                <th>创建时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={isDirectorTestView ? 9 : 8}>
                    <div className="table-empty">
                      <strong>暂无符合条件的客户</strong>
                    </div>
                  </td>
                </tr>
              )}

              {filteredCustomers.map((customer) => {
                const belongStatus = customer.customerBelongStatus || 'unassigned'
                const canClaim = belongStatus !== 'assigned'
                return (
                  <tr key={customer.id}>
                    <td className="checkbox-col">
                      <input
                        className="table-checkbox"
                        type="checkbox"
                        checked={selectedIds.includes(customer.id)}
                        onChange={(event) => {
                          setSelectedIds((prev) => event.target.checked ? [...new Set([...prev, customer.id])] : prev.filter((id) => id !== customer.id))
                        }}
                      />
                    </td>
                    <td className="cell-strong">KH{`${customer.id}`.padStart(4, '0')}</td>
                    <td className="cell-strong">{customer.company || '未命名客户'}</td>
                    <td>{customer.name || '未填写'}</td>
                    <td>{customer.phone}</td>
                    <td>{getCustomerOpportunityCount(customer)}</td>
                    <td>{formatServerTimestamp(customer.createdAt, SERVER_NOW)}</td>
                    <td className="actions-col">
                      {isDirectorTestView && (
                        <button type="button" className="table-link" onClick={() => navigate(getMarketingCustomerDetailRoute(customer.id))}>详情</button>
                      )}
                      {isDirectorTestView && belongStatus === 'assigned' && (
                        <button type="button" className="table-link danger" onClick={() => openReturnDialog(customer)}>退回</button>
                      )}
                      {isDirectorTestView ? (
                        <>
                          <button type="button" className="table-link" onClick={() => openTransferDialog(customer)}>
                            {belongStatus === 'assigned' ? '转派' : '指派'}
                          </button>
                        </>
                      ) : canClaim ? (
                        <button type="button" className="table-link table-link-centered" onClick={() => openClaimDialog([customer.id])}>申请</button>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={!!returnDialogCustomer}
        title="退回线索"
        onClose={() => setReturnDialogCustomer(null)}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setReturnDialogCustomer(null)}>取消</button>
            <button type="button" className="primary-btn danger-btn" onClick={handleReturnConfirm}>确认退回</button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>确认退回至线索？</strong>
            是否将客户“{returnDialogCustomer?.company || returnDialogCustomer?.name || '未命名客户'}”退回至线索？
            退回线索后，此客户下已挂载的商机将自动删除。
          </div>
        </div>
      </Dialog>

      <Dialog
        open={claimDialogIds.length > 0}
        title={claimDialogIds.length > 1 ? '批量申请客户' : '申请客户'}
        onClose={() => {
          setClaimDialogIds([])
        }}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => {
              setClaimDialogIds([])
            }}>取消</button>
            <button type="button" className="primary-btn" onClick={handleClaimSubmit}>确认申请</button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>客户申请说明</strong>
            {claimDialogIds.length > 1
              ? `确认申请已选 ${claimDialogIds.length} 位客户吗？确认后这些客户会直接进入你的“我的客户”。`
              : '确认申请当前客户吗？确认后该客户会直接进入你的“我的客户”。'}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={syncDialogOpen}
        title="线索同步转客户"
        onClose={() => setSyncDialogOpen(false)}
        panelClassName="public-create-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setSyncDialogOpen(false)}>取消</button>
            <button type="button" className="primary-btn" onClick={() => handleSyncSelected(selectedSyncLeadIds)} disabled={selectedSyncLeadIds.length === 0}>同步选中</button>
          </>
        )}
      >
        <div className="customer-sync-shell">
          <div className="customer-sync-toolbar">
            <div className="assign-dialog-copy">
              客户新增来源于线索转化。系统已自动拉取当前用户作为跟进人的所有线索，可单选/多选同步到客户库；同步后客户自动继承线索基础信息，历史进展可按条勾选导入，后续可继续转化商机。
            </div>
            <label className="search-box search-box-field customer-sync-search">
              <span>线索搜索</span>
              <div className="search-box-input-wrap">
                <Search size={16} />
                <input value={syncKeyword} onChange={(event) => setSyncKeyword(event.target.value)} placeholder="搜索线索ID/公司/联系人/手机号" />
              </div>
            </label>
          </div>

          <div className="customer-sync-list">
            {syncableLeads.length === 0 && (
              <div className="timeline-empty-panel">
                <strong>暂无可同步线索</strong>
                <p>当前用户暂时没有负责跟进的线索，或线索尚未进入可转客户流程。</p>
              </div>
            )}

            {syncableLeads.map((lead) => {
              const expanded = expandedSyncLeadIds.includes(lead.id)
              const checked = selectedSyncLeadIds.includes(lead.id)
              const customerStatus = mapLeadStatusToCustomerStatus(lead.status)
              const sortedFollowRecords = [...lead.followRecords].sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime())
              const selectedFollowRecordIds = selectedSyncFollowRecordIdsByLead[lead.id] ?? sortedFollowRecords.map((record) => record.id)

              return (
                <article key={lead.id} className={`customer-sync-item ${checked ? 'is-selected' : ''}`}>
                  <div className="customer-sync-item-top">
                    <label className="customer-sync-check">
                      <input
                        className="table-checkbox"
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          setSelectedSyncLeadIds((prev) => event.target.checked ? [...new Set([...prev, lead.id])] : prev.filter((id) => id !== lead.id))
                        }}
                      />
                      <span />
                    </label>

                    <div className="customer-sync-main">
                      <div className="customer-sync-headline">
                        <strong>{lead.company || lead.name || `线索${lead.id}`}</strong>
                        <span className="count-tag">线索ID：XS{`${lead.id}`.padStart(4, '0')}</span>
                        <span className={`status-badge status-${mapCustomerStatusToLeadStatus(customerStatus)}`}>{getCustomerStatusText(customerStatus)}</span>
                      </div>
                      <div className="customer-sync-meta">
                        <span>联系人：{lead.name || '未填写'}</span>
                        <span>手机号：{lead.phone}</span>
                        <span>跟进人：{lead.owner || '未分配'}</span>
                        <span>行业：{lead.industry || '未填写'}</span>
                        <span>可转化商机：{lead.company || lead.name || '当前线索'}</span>
                      </div>
                    </div>

                    <button type="button" className="table-link" onClick={() => toggleSyncLeadHistory(lead.id)}>
                      <History size={14} />
                      {expanded ? '收起进展' : '展开进展'}
                    </button>
                  </div>

                  {expanded && (
                    <div className="customer-sync-history">
                      <div className="customer-sync-history-head">
                        <span>历史进展信息</span>
                        {sortedFollowRecords.length > 0 && (
                          <div className="customer-sync-history-actions">
                            <span>{`已选 ${selectedFollowRecordIds.length} / ${sortedFollowRecords.length} 条`}</span>
                            <button
                              type="button"
                              className="table-link"
                              onClick={() => setSelectedSyncFollowRecordIdsByLead((prev) => ({
                                ...prev,
                                [lead.id]: sortedFollowRecords.map((record) => record.id),
                              }))}
                            >
                              全选
                            </button>
                            <button
                              type="button"
                              className="table-link danger"
                              onClick={() => setSelectedSyncFollowRecordIdsByLead((prev) => ({
                                ...prev,
                                [lead.id]: [],
                              }))}
                            >
                              清空
                            </button>
                          </div>
                        )}
                      </div>
                      {sortedFollowRecords.length === 0 && (
                        <div className="timeline-empty-state">暂无历史跟进记录</div>
                      )}
                      {sortedFollowRecords.map((record) => (
                        <div key={record.id} className="customer-sync-history-item">
                          <div className="customer-sync-history-selectable">
                            <input
                              className="table-checkbox"
                              type="checkbox"
                              checked={selectedFollowRecordIds.includes(record.id)}
                              onChange={(event) => {
                                setSelectedSyncFollowRecordIdsByLead((prev) => {
                                  const currentIds = prev[lead.id] ?? sortedFollowRecords.map((item) => item.id)
                                  return {
                                    ...prev,
                                    [lead.id]: event.target.checked
                                      ? [...new Set([...currentIds, record.id])]
                                      : currentIds.filter((item) => item !== record.id),
                                  }
                                })
                              }}
                            />
                            <div className="customer-sync-history-copy">
                              <div className="customer-sync-history-top">
                                <strong>{record.title}</strong>
                                <span>{formatServerTimestamp(record.eventTime, SERVER_NOW)}</span>
                              </div>
                              <p>{record.summary || record.content || '暂无摘要'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={assignDialogIds.length > 0}
        title="指派客户"
        onClose={() => setAssignDialogIds([])}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setAssignDialogIds([])}>取消</button>
            <button type="button" className="primary-btn" onClick={handleAssignConfirm}>确认指派</button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>指派说明</strong>
            当前将指派 {assignDialogIds.length} 位客户，确认后会直接分配到所选客户销售名下。
          </div>
          <div className="dialog-form-stack">
            <div className="field-block">
              <span className="field-label">目标销售</span>
              <select value={assignOwner} onChange={(event) => setAssignOwner(event.target.value)}>
                {ownerOptions.map((owner) => <option key={owner} value={owner}>{owner}</option>)}
              </select>
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={dialogMode === 'transfer'}
        title="客户转派"
        onClose={() => setDialogMode(null)}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogMode(null)}>取消</button>
            <button type="button" className="primary-btn" onClick={handleTransferSubmit}>
              <ArrowRightLeft size={16} />
              <span>确认转派</span>
            </button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>转派客户</strong>
            {activeCustomer?.company || activeCustomer?.name || '未命名客户'}
          </div>
          <div className="dialog-form-stack">
            <div className="field-block">
              <span className="field-label">目标销售</span>
              <select value={transferOwner} onChange={(event) => setTransferOwner(event.target.value)}>
                {ownerOptions.map((owner) => <option key={owner} value={owner}>{owner}</option>)}
              </select>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function downloadCustomerExcel(rows: LeadItem[]) {
  const columns: Array<{ title: string, value: (row: LeadItem) => string }> = [
    { title: '客户ID', value: (row) => `KH${`${row.id}`.padStart(4, '0')}` },
    { title: '客户名称', value: (row) => row.company },
    { title: '联系人', value: (row) => row.name },
    { title: '手机号', value: (row) => row.phone },
    { title: '合作状态', value: (row) => getCustomerStatusText(mapLeadStatusToCustomerStatus(row.status)) },
    { title: '行业分类', value: (row) => row.industry || '' },
    { title: '创建时间', value: (row) => formatServerTimestamp(row.createdAt, SERVER_NOW) },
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
  link.download = `客户导出_${Date.now()}.xls`
  link.click()
  URL.revokeObjectURL(url)
}

function escapeCell(value: string) {
  return value
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;')
}
