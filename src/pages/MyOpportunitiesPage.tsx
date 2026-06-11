import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { Download, Plus } from 'lucide-react'
import { ListHeaderBar } from '@/components/common/ListHeaderBar'
import { ListTableFooter } from '@/components/common/ListTableFooter'
import { useLocation, useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getOpportunityDetailRoute } from '@/constants/routes'
import { getSolutionProducts, readStoredProductSolutions } from '@/data/productSolutions'
import { useAppStore } from '@/store/useAppStore'
import type { OpportunityStage } from '@/types/app'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'
import { getCustomerVisibleFollowRecords } from '@/utils/customer'
import { getOpportunitySolutionName, opportunityStageOptions } from '@/utils/opportunity'

const DEFAULT_PAGE_SIZE = 10

export default function MyOpportunitiesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const opportunities = useAppStore((state) => state.opportunities)
  const createOpportunity = useAppStore((state) => state.createOpportunity)
  const pushToast = useAppStore((state) => state.pushToast)

  const [keyword, setKeyword] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [selectedSolutionId, setSelectedSolutionId] = useState('')
  const [ownerName, setOwnerName] = useState(currentUser?.name || '')
  const [stage, setStage] = useState<OpportunityStage>('requirements_confirmation')
  const [businessProgress, setBusinessProgress] = useState('')
  const [selectedFollowRecordIds, setSelectedFollowRecordIds] = useState<string[]>([])
  const [opportunityName, setOpportunityName] = useState('')
  const [opportunityNameEdited, setOpportunityNameEdited] = useState(false)
  const [createConfirmOpen, setCreateConfirmOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pageJumpValue, setPageJumpValue] = useState('')

  useEffect(() => {
    document.title = '我的商机 - AI营销管理平台'
  }, [])

  const customers = useMemo(
    () => leads
      .filter((item) => customerLeadIds.includes(item.id))
      .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()),
    [customerLeadIds, leads],
  )

  const selectedCustomer = useMemo(
    () => customers.find((item) => item.id === Number(customerId)),
    [customerId, customers],
  )
  const selectedCustomerFollowRecords = useMemo(
    () => selectedCustomer ? getCustomerVisibleFollowRecords(selectedCustomer) : [],
    [selectedCustomer],
  )
  const solutionOptions = useMemo(
    () => readStoredProductSolutions().sort((left, right) => left.id.localeCompare(right.id)),
    [],
  )
  const selectedSolution = useMemo(
    () => solutionOptions.find((item) => item.id === selectedSolutionId) ?? null,
    [selectedSolutionId, solutionOptions],
  )
  const selectedSolutionProducts = useMemo(
    () => selectedSolution ? getSolutionProducts(selectedSolution) : [],
    [selectedSolution],
  )
  const generatedOpportunityName = useMemo(
    () => buildOpportunityName(selectedCustomer?.company || selectedCustomer?.name || '', selectedSolution?.name || ''),
    [selectedCustomer, selectedSolution],
  )
  const salesOptions = useMemo(
    () => Array.from(new Set(leads.flatMap((item) => [item.owner, item.customerOwnerName || '']).filter(Boolean))),
    [leads],
  )
  const customerLevelMap = useMemo(
    () => new Map(customers.map((item) => [item.id, item.level])),
    [customers],
  )

  const rows = useMemo(
    () => opportunities.filter((item) => {
      const ownerMatched = isDirectorTestView ? true : item.ownerName === currentUser?.name
      const keywordMatched = !keyword.trim() || [
        item.opportunityName,
        item.customerName,
        getOpportunitySolutionName(item),
      ].join('').includes(keyword.trim())
      return ownerMatched && keywordMatched
    }),
    [currentUser?.name, isDirectorTestView, keyword, opportunities],
  )
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const currentPageRows = rows.slice(startIndex, startIndex + pageSize)

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  const resetCreateForm = () => {
    setCustomerId('')
    setSelectedSolutionId('')
    setOwnerName(currentUser?.name || '')
    setStage('requirements_confirmation')
    setBusinessProgress('')
    setSelectedFollowRecordIds([])
    setOpportunityName('')
    setOpportunityNameEdited(false)
  }

  const applyCustomerPreset = (nextCustomerId: string) => {
    const nextCustomer = customers.find((item) => item.id === Number(nextCustomerId))
    setCustomerId(nextCustomerId)
    setSelectedSolutionId('')
    setOwnerName(currentUser?.name || nextCustomer?.customerOwnerName || '')
    setBusinessProgress('')
    setSelectedFollowRecordIds(nextCustomer ? getCustomerVisibleFollowRecords(nextCustomer).map((item) => item.id) : [])
    setOpportunityName('')
    setOpportunityNameEdited(false)
  }

  const openCreateDialog = (presetCustomerId = '') => {
    resetCreateForm()
    if (presetCustomerId) {
      applyCustomerPreset(presetCustomerId)
    }
    setDialogOpen(true)
  }

  useEffect(() => {
    const state = location.state as { openCreateDialog?: boolean, customerId?: string | number } | null
    if (!state?.openCreateDialog) return

    openCreateDialog(state.customerId ? String(state.customerId) : '')
    navigate(location.pathname, { replace: true, state: null })
  }, [customers, location.pathname, location.state, navigate])

  useEffect(() => {
    if (opportunityNameEdited) {
      return
    }
    setOpportunityName(generatedOpportunityName)
  }, [generatedOpportunityName, opportunityNameEdited])

  const validateCreateForm = () => {
    if (!selectedCustomer) {
      pushToast('warning', '请先选择公司名称。')
      return false
    }
    if (!selectedSolution) {
      pushToast('warning', '请先选择关联解决方案。')
      return false
    }
    if (!opportunityName.trim()) {
      pushToast('warning', '请先填写商机名称。')
      return false
    }
    if (!ownerName.trim()) {
      pushToast('warning', '请先填写商机负责人。')
      return false
    }
    return true
  }

  const handleCreateSubmit = () => {
    if (!validateCreateForm()) {
      return
    }
    setCreateConfirmOpen(true)
  }

  const submitCreateOpportunity = () => {
    if (!selectedCustomer || !selectedSolution || !opportunityName.trim() || !ownerName.trim()) {
      setCreateConfirmOpen(false)
      if (!opportunityName.trim()) {
        pushToast('warning', '请先填写商机名称。')
      }
      return
    }

    const result = createOpportunity({
      customerId: selectedCustomer.id,
      opportunityName: opportunityName.trim(),
      solutionId: selectedSolution.id,
      solutionName: selectedSolution.name.trim(),
      ownerName: ownerName.trim(),
      applicantName: currentUser?.name || '当前用户',
      businessProgress: businessProgress.trim(),
      selectedFollowRecordIds,
      stage,
      expectedDealDate: buildExpectedDealDate(),
    })

    if (!result.created) {
      if (result.reason === 'duplicate') {
        pushToast('warning', '当前客户下已存在同名同解决方案商机，请勿重复创建。')
        return
      }
      pushToast('warning', '客户信息不存在或已失效，请重新选择。')
      return
    }

    pushToast('success', `商机已创建并直接归属到 ${ownerName.trim()} 名下。`)
    setCreateConfirmOpen(false)
    setDialogOpen(false)
    resetCreateForm()
  }

  const handleExport = () => {
    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的商机。')
      return
    }

    const headers = ['商机 ID', '商机名称', '客户名称', '关联解决方案', '商机等级', '商机状态', '负责人']
    const html = `
      <table>
        <thead><tr>${headers.map((item) => `<th>${item}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows.map((item) => `<tr>
            <td>${escapeCell(getOpportunityDisplayId(item.id))}</td>
            <td>${escapeCell(item.opportunityName)}</td>
            <td>${escapeCell(item.customerName)}</td>
            <td>${escapeCell(getOpportunitySolutionName(item))}</td>
            <td>${escapeCell(getOpportunityLevelText(customerLevelMap.get(item.customerId)))}</td>
            <td>${escapeCell(getOpportunityStatusText(item))}</td>
            <td>${escapeCell(item.ownerName)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    `
    const blob = new Blob([`\ufeff${html}`], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `我的商机_${Date.now()}.xls`
    link.click()
    URL.revokeObjectURL(url)
    pushToast('success', `已导出 ${rows.length} 条商机数据。`)
  }

  const handlePageJump = (value: number) => {
    if (!value || value < 1 || value > totalPages) {
      pushToast('warning', `请输入 1 到 ${totalPages} 之间的页码。`)
      return
    }
    setPage(value)
  }


  return (
    <div className="lead-page">
      <ListHeaderBar
        title="我的商机"
        count={rows.length}
        keyword={keyword}
        onKeywordChange={setKeyword}
        searchPlaceholder="搜索商机名称/客户名称/解决方案"
        onReset={() => {
          setKeyword('')
          setPage(1)
        }}
        actions={[
          { key: 'create', label: '新增商机', icon: <Plus size={16} />, onClick: () => openCreateDialog(), variant: 'primary' },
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
                <th>商机 ID</th>
                <th>商机名称</th>
                <th>客户名称</th>
                <th>关联解决方案</th>
                <th>商机等级</th>
                <th>商机状态</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="table-empty">
                      <strong>暂无商机数据</strong>
                    </div>
                  </td>
                </tr>
              )}

              {currentPageRows.map((item) => (
                <tr key={item.id}>
                  <td>{getOpportunityDisplayId(item.id)}</td>
                  <td className="cell-strong">{item.opportunityName}</td>
                  <td>{item.customerName}</td>
                  <td>{getOpportunitySolutionName(item)}</td>
                  <td>{getOpportunityLevelText(customerLevelMap.get(item.customerId))}</td>
                  <td><span className={`status-badge ${item.status === 'closed' ? 'status-closed' : 'status-following'}`}>{getOpportunityStatusText(item)}</span></td>
                  <td className="actions-col">
                    <button type="button" className="table-link table-link-centered" onClick={() => navigate(getOpportunityDetailRoute(item.id))}>详情</button>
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
        open={dialogOpen}
        title="新增商机"
        onClose={() => {
          setDialogOpen(false)
          setCreateConfirmOpen(false)
        }}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogOpen(false)}>取消</button>
            <button type="button" className="primary-btn" onClick={handleCreateSubmit}>确定</button>
          </>
        )}
      >
        <div className="dialog-form-stack">
          <label className="field-block compact">
            <span className="field-label required">公司名称</span>
            <select value={customerId} onChange={(event) => {
              applyCustomerPreset(event.target.value)
            }}
            >
              <option value="">请选择公司</option>
              {customers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.company || item.name || `客户${item.id}`}
                </option>
              ))}
            </select>
          </label>

          {selectedCustomer && (
            <div className="dialog-intro-card">
              客户联系人：{selectedCustomer.name || '未填写'} / {selectedCustomer.phone || '未填写'}
              <br />
              当前客户销售：{selectedCustomer.customerOwnerName || '未设置'}
            </div>
          )}

          <label className="field-block compact">
            <span className="field-label required">关联解决方案</span>
            <select
              value={selectedSolutionId}
              onChange={(event) => {
                setSelectedSolutionId(event.target.value)
              }}
            >
              <option value="">请选择解决方案</option>
              {solutionOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id} | {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field-block compact">
            <span className="field-label required">商机名称</span>
            <input
              value={opportunityName}
              onChange={(event) => {
                const nextValue = event.target.value
                setOpportunityName(nextValue)
                setOpportunityNameEdited(nextValue.trim() !== generatedOpportunityName.trim())
              }}
              placeholder="请填写商机名称"
            />
          </label>
          <div className="field-block full-span">
            <span className="field-label">组合产品</span>
            <div className="dialog-intro-card">
              <p className="scenario-text-block">
                {selectedSolutionProducts.length > 0
                  ? selectedSolutionProducts.map((item) => `${item.moduleName}（${item.id}）`).join('\n')
                  : '选择解决方案后自动带入组合产品'}
              </p>
            </div>
          </div>
          <label className="field-block compact">
            <span className="field-label required">商机负责人</span>
            <input list="opportunity-owner-options" value={ownerName} onChange={(event) => setOwnerName(event.target.value)} placeholder="请选择或输入商机负责人" />
            <datalist id="opportunity-owner-options">
              {salesOptions.map((item) => <option key={item} value={item} />)}
            </datalist>
          </label>
          <label className="field-block compact">
            <span className="field-label">商机状态</span>
            <select value={stage} onChange={(event) => setStage(event.target.value as OpportunityStage)}>
              {opportunityStageOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="field-block full-span">
            <span className="field-label">商机进展</span>
            <textarea
              value={businessProgress}
              onChange={(event) => setBusinessProgress(event.target.value)}
              rows={4}
              placeholder="请填写当前商机进展说明"
            />
          </label>
          {selectedCustomer && (
            <div className="opportunity-follow-picker">
              <div className="opportunity-follow-picker-header">
                <strong>历史跟进记录</strong>
                <button
                  type="button"
                  className="table-link"
                  onClick={() => setSelectedFollowRecordIds(
                    selectedFollowRecordIds.length === selectedCustomerFollowRecords.length
                      ? []
                      : selectedCustomerFollowRecords.map((item) => item.id),
                  )}
                >
                  {selectedFollowRecordIds.length === selectedCustomerFollowRecords.length ? '取消全选' : '全选带入'}
                </button>
              </div>
              {selectedCustomerFollowRecords.length === 0 ? (
                <div className="dialog-intro-card">当前客户暂无历史跟进记录可带入。</div>
              ) : (
                <div className="opportunity-follow-picker-list">
                  {selectedCustomerFollowRecords
                    .slice()
                    .sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime())
                    .map((record) => (
                      <label key={record.id} className="opportunity-follow-option">
                        <input
                          className="table-checkbox"
                          type="checkbox"
                          checked={selectedFollowRecordIds.includes(record.id)}
                          onChange={() => toggleFollowRecord(record.id, setSelectedFollowRecordIds)}
                        />
                        <div className="opportunity-follow-option-copy">
                          <div className="opportunity-follow-option-head">
                            <strong>{record.title}</strong>
                            <span>{formatServerTimestamp(record.eventTime, SERVER_NOW)}</span>
                          </div>
                          <p>{record.summary || record.content || '暂无跟进摘要'}</p>
                        </div>
                      </label>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={createConfirmOpen}
        title="确认创建商机"
        onClose={() => setCreateConfirmOpen(false)}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setCreateConfirmOpen(false)}>返回修改</button>
            <button type="button" className="primary-btn" onClick={submitCreateOpportunity}>确认创建</button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>商机创建说明</strong>
            {`确认创建“${opportunityName || '当前商机'}”吗？确认后会直接归属到 ${ownerName.trim() || '所选负责人'} 名下，不再经过销售总监审批。`}
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function buildExpectedDealDate() {
  const date = new Date(SERVER_NOW)
  date.setDate(date.getDate() + 30)
  return date.toISOString().slice(0, 10)
}

function buildOpportunityName(companyName: string, productLine: string) {
  if (!companyName || !productLine) {
    return ''
  }
  return `${companyName}${productLine}商机`
}

function getOpportunityDisplayId(id: string) {
  const matchedNumbers = id.match(/\d+/g)
  if (!matchedNumbers || matchedNumbers.length === 0) {
    return id
  }
  return matchedNumbers.join('').slice(-4).padStart(4, '0')
}

function getOpportunityStatusText(opportunity: {
  status: 'open' | 'closed'
  stage: OpportunityStage
  followRecords: Array<unknown>
}) {
  if (opportunity.status === 'closed') {
    return '已关闭'
  }

  switch (opportunity.stage) {
    case 'contract_signing':
    case 'delivery_acceptance':
      return '已确定立项'
    case 'solution_planning':
    case 'quote_negotiation':
      return '合作可行性了解中'
    case 'requirements_confirmation':
    default:
      return opportunity.followRecords.length > 0 ? '已了解需求' : '准备沟通'
  }
}

function getOpportunityLevelText(level?: string) {
  if (!level) {
    return '未填写'
  }
  return `${level}级`
}

function toggleFollowRecord(recordId: string, setter: Dispatch<SetStateAction<string[]>>) {
  setter((current) => (current.includes(recordId) ? current.filter((item) => item !== recordId) : [...current, recordId]))
}

function escapeCell(value: string) {
  return value
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;')
}
