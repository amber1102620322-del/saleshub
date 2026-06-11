import { useEffect, useMemo, useState } from 'react'
import { Download, History, Plus, Search } from 'lucide-react'
import { ListHeaderBar } from '@/components/common/ListHeaderBar'
import { ListTableFooter } from '@/components/common/ListTableFooter'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getMarketingCustomerDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { LeadItem } from '@/types/app'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'

const salesCandidates = ['陈晓彤', '李泽楷', '王敏', '赵启航']
const DEFAULT_PAGE_SIZE = 10

export default function CustomerListPage() {
  const navigate = useNavigate()
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const currentUser = useAppStore((state) => state.currentUser)
  const opportunities = useAppStore((state) => state.opportunities)
  const syncLeadsToCustomers = useAppStore((state) => state.syncLeadsToCustomers)
  const pushToast = useAppStore((state) => state.pushToast)

  const [keyword, setKeyword] = useState('')
  const [syncDialogOpen, setSyncDialogOpen] = useState(false)
  const [syncKeyword, setSyncKeyword] = useState('')
  const [selectedSyncLeadIds, setSelectedSyncLeadIds] = useState<number[]>([])
  const [selectedSyncFollowRecordIdsByLead, setSelectedSyncFollowRecordIdsByLead] = useState<Record<number, string[]>>({})
  const [expandedSyncLeadIds, setExpandedSyncLeadIds] = useState<number[]>([])
  const [createOwner, setCreateOwner] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pageJumpValue, setPageJumpValue] = useState('')

  useEffect(() => {
    document.title = '客户列表 - AI营销管理平台'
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

  const opportunityCountMap = useMemo(() => {
    const counts = new Map<number, number>()
    opportunities.forEach((item) => {
      counts.set(item.customerId, (counts.get(item.customerId) || 0) + 1)
    })
    return counts
  }, [opportunities])

  const filteredCustomers = useMemo(() => {
    const customerIdSet = new Set(customerLeadIds)

    return leads.filter((item) => {
      if (!customerIdSet.has(item.id)) {
        return false
      }
      const keywordMatched = !keyword.trim() || [
        `${item.id}`,
        item.company,
        item.name,
        item.phone,
        item.industry,
        item.owner,
        item.customerOwnerName,
      ].join(' ').toLowerCase().includes(keyword.trim().toLowerCase())
      return keywordMatched
    }).sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
  }, [customerLeadIds, keyword, leads])

  const syncableLeads = useMemo(() => {
    const currentName = currentUser?.name ?? ''
    const customerIdSet = new Set(customerLeadIds)
    const keyword = syncKeyword.trim().toLowerCase()

    return leads
      .filter((item) => {
        const isFollower = !!currentName && item.owner === currentName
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

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const currentPageCustomers = filteredCustomers.slice(startIndex, startIndex + pageSize)

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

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

  const openCreateDialog = () => {
    setSyncDialogOpen(true)
    setSyncKeyword('')
    setSelectedSyncLeadIds([])
    setSelectedSyncFollowRecordIdsByLead({})
    setExpandedSyncLeadIds([])
    setCreateOwner('')
  }

  const handleExport = () => {
    const rows = filteredCustomers
    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的客户数据。')
      return
    }
    downloadCustomerExcel(rows, opportunityCountMap)
    pushToast('success', `已导出 ${rows.length} 条客户数据。`)
  }

  const handleReset = () => {
    setKeyword('')
    setPage(1)
  }

  const handlePageJump = (value: number) => {
    if (!value || value < 1 || value > totalPages) {
      pushToast('warning', `请输入 1 到 ${totalPages} 之间的页码。`)
      return
    }
    setPage(value)
  }

  const handleSyncSelected = (leadIds: number[]) => {
    if (leadIds.length === 0) {
      pushToast('warning', '请先选择需要同步的线索。')
      return
    }
    if (!createOwner.trim()) {
      pushToast('warning', '请先选择客户销售负责人。')
      return
    }

    const followRecordSelections = Object.fromEntries(
      leadIds.map((leadId) => [leadId, selectedSyncFollowRecordIdsByLead[leadId] || []]),
    ) as Record<number, string[]>
    const result = syncLeadsToCustomers(leadIds, createOwner.trim(), followRecordSelections)
    if (result.syncedCount === 0) {
      pushToast('warning', '所选线索已全部同步到客户库。')
      return
    }

    pushToast('success', `已新增 ${result.syncedCount} 条客户，并绑定到客户销售负责人：${createOwner.trim()}。`)
    setSelectedSyncLeadIds([])
    setSelectedSyncFollowRecordIdsByLead({})
    setSyncDialogOpen(false)
  }

  const toggleSyncLeadHistory = (leadId: number) => {
    setExpandedSyncLeadIds((prev) => prev.includes(leadId) ? prev.filter((item) => item !== leadId) : [...prev, leadId])
  }

  return (
    <div className="lead-page">
      <ListHeaderBar
        title="客户列表"
        count={filteredCustomers.length}
        keyword={keyword}
        onKeywordChange={setKeyword}
        searchPlaceholder="搜索客户ID/名称/联系人/行业/手机号"
        onReset={handleReset}
        actions={[
          { key: 'create', label: '新增客户', icon: <Plus size={16} />, onClick: openCreateDialog, variant: 'primary' },
        ]}
        menuActions={[
          { key: 'export', label: '批量导出', icon: <Download size={16} />, onClick: handleExport },
        ]}
      />

      <section className="table-card">
        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>客户ID</th>
                <th>客户名称</th>
                <th>联系人</th>
                <th>行业分类</th>
                <th>已挂载商机</th>
                <th>创建时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="table-empty">
                      <strong>暂无符合条件的客户</strong>
                    </div>
                  </td>
                </tr>
              )}

              {currentPageCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td className="cell-strong">KH{`${customer.id}`.padStart(4, '0')}</td>
                  <td className="cell-strong">{customer.company || '未命名客户'}</td>
                  <td>{customer.name || '未填写'}</td>
                  <td>{customer.industry || '未填写'}</td>
                  <td>{opportunityCountMap.get(customer.id) || 0}</td>
                  <td>{formatServerTimestamp(customer.createdAt, SERVER_NOW)}</td>
                  <td className="actions-col">
                    <button type="button" className="table-link table-link-centered" onClick={() => navigate(getMarketingCustomerDetailRoute(customer.id))}>详情</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListTableFooter
          pageSize={pageSize}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize)
            setPage(1)
          }}
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setPage}
          pageJumpValue={pageJumpValue}
          onPageJumpValueChange={setPageJumpValue}
          onPageJump={handlePageJump}
        />
      </section>

      <Dialog
        open={syncDialogOpen}
        title="新增客户"
        onClose={() => setSyncDialogOpen(false)}
        panelClassName="public-create-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setSyncDialogOpen(false)}>取消</button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => handleSyncSelected(selectedSyncLeadIds)}
              disabled={selectedSyncLeadIds.length === 0 || !createOwner.trim()}
            >
              同步选中
            </button>
          </>
        )}
      >
        <div className="customer-sync-shell">
          <div className="customer-sync-toolbar">
            <div className="assign-dialog-copy">
              客户新增来源于线索转化。请选择客户销售负责人后，可单选/多选将线索同步为客户；客户会继承线索基础信息，历史进展可按条勾选导入。
            </div>
            <label className="field-block compact">
              <span className="field-label required">客户销售负责人</span>
              <select
                value={createOwner}
                onChange={(event) => setCreateOwner(event.target.value)}
              >
                <option value="" disabled>请选择客户销售负责人</option>
                {ownerOptions.map((owner) => <option key={owner} value={owner} />)}
              </select>
            </label>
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
                      </div>
                      <div className="customer-sync-meta">
                        <span>联系人：{lead.name || '未填写'}</span>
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
    </div>
  )
}

function downloadCustomerExcel(rows: LeadItem[], opportunityCountMap: Map<number, number>) {
  const columns: Array<{ title: string, value: (row: LeadItem) => string }> = [
    { title: '客户ID', value: (row) => `KH${`${row.id}`.padStart(4, '0')}` },
    { title: '客户名称', value: (row) => row.company },
    { title: '联系人', value: (row) => row.name },
    { title: '行业分类', value: (row) => row.industry || '' },
    { title: '已挂载商机', value: (row) => `${opportunityCountMap.get(row.id) || 0}` },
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
