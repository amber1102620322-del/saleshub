import { useEffect, useMemo, useState } from 'react'
import { Clock3, FileClock, History, RefreshCcw, Upload } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { OPPORTUNITY_MY_ROUTE } from '@/constants/routes'
import { getSolutionProducts, getSolutionProductSummary, readStoredProductSolutions, type ProductSolutionRecord } from '@/data/productSolutions'
import { useAppStore } from '@/store/useAppStore'
import type { LeadItem, OpportunityItem } from '@/types/app'
import { formatServerTimestamp, SERVER_NOW } from '@/utils/date'
import { getOpportunitySolutionName, getOpportunityStageText } from '@/utils/opportunity'

type OpportunityDetailTab = 'company' | 'analysis' | 'team' | 'solution' | 'follow' | 'change'
type DetailViewMode = 'summary' | 'raw'
type DialogState =
  | { type: 'transfer', item: OpportunityItem }
  | { type: 'close', item: OpportunityItem }
  | null

export default function OpportunityDetailPage() {
  const navigate = useNavigate()
  const { opportunityId } = useParams()
  const leads = useAppStore((state) => state.leads)
  const opportunities = useAppStore((state) => state.opportunities)
  const patchOpportunity = useAppStore((state) => state.patchOpportunity)
  const currentUser = useAppStore((state) => state.currentUser)
  const submitOpportunityTransferApplications = useAppStore((state) => state.submitOpportunityTransferApplications)
  const submitOpportunityCloseApplications = useAppStore((state) => state.submitOpportunityCloseApplications)
  const pushToast = useAppStore((state) => state.pushToast)
  const [activeTab, setActiveTab] = useState<OpportunityDetailTab>('company')
  const [detailViewMode, setDetailViewMode] = useState<DetailViewMode>('summary')
  const [expandedRecordIds, setExpandedRecordIds] = useState<string[]>([])
  const [historyRecordId, setHistoryRecordId] = useState<string | null>(null)
  const [dialogState, setDialogState] = useState<DialogState>(null)
  const [changeSolutionOpen, setChangeSolutionOpen] = useState(false)
  const [editSolutionId, setEditSolutionId] = useState('')
  const [transferOwner, setTransferOwner] = useState('')
  const [closeReason, setCloseReason] = useState('')

  const opportunity = useMemo(
    () => opportunities.find((item) => item.id === opportunityId),
    [opportunities, opportunityId],
  )
  const customerLead = useMemo(
    () => opportunity ? leads.find((item) => item.id === opportunity.customerId) ?? null : null,
    [leads, opportunity],
  )
  const historyRecord = useMemo(
    () => opportunity?.followRecords.find((item) => item.id === historyRecordId) ?? null,
    [historyRecordId, opportunity],
  )
  const solutionOptions = useMemo(
    () => readStoredProductSolutions().sort((left, right) => left.id.localeCompare(right.id)),
    [],
  )
  const selectedEditSolution = useMemo(
    () => solutionOptions.find((item) => item.id === editSolutionId)
      ?? solutionOptions.find((item) => item.name === getOpportunitySolutionName(opportunity ?? { solutionName: '', productName: '' }))
      ?? null,
    [editSolutionId, opportunity, solutionOptions],
  )
  const currentSolution = useMemo(
    () => solutionOptions.find((item) => item.id === opportunity?.solutionId)
      ?? solutionOptions.find((item) => item.name === getOpportunitySolutionName(opportunity ?? { solutionName: '', productName: '' }))
      ?? null,
    [opportunity, solutionOptions],
  )
  const selectedEditSolutionProducts = useMemo(
    () => selectedEditSolution ? getSolutionProducts(selectedEditSolution) : [],
    [selectedEditSolution],
  )
  const currentSolutionProducts = useMemo(
    () => currentSolution ? getSolutionProducts(currentSolution) : [],
    [currentSolution],
  )
  const salesOptions = useMemo(
    () => Array.from(new Set(leads.flatMap((item) => [item.owner, item.customerOwnerName || '']).filter(Boolean))),
    [leads],
  )

  useEffect(() => {
    document.title = '商机详情 - AI营销管理平台'
  }, [])

  if (!opportunity) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>商机详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>未找到对应商机</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(OPPORTUNITY_MY_ROUTE)}>返回我的商机</button>
        </div>
      </section>
    )
  }

  const sortedRecords = [...opportunity.followRecords].sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime())

  const openDialog = (nextState: DialogState) => {
    setDialogState(nextState)
    if (!nextState) {
      return
    }

    if (nextState.type === 'transfer') {
      setTransferOwner(nextState.item.ownerName || '')
    }

    if (nextState.type === 'close') {
      setCloseReason(nextState.item.closeReason || '')
    }
  }

  const submitDialog = () => {
    if (!dialogState) {
      return
    }

    if (dialogState.type === 'transfer') {
      if (!transferOwner) {
        pushToast('warning', '请选择目标销售。')
        return
      }

      const result = submitOpportunityTransferApplications(
        [dialogState.item.id],
        currentUser?.name || '当前用户',
        transferOwner,
        `申请将商机转派给 ${transferOwner}`,
      )
      if (result.createdCount === 0) {
        pushToast('warning', '当前商机已存在待审批转派申请，或暂不能重复转派。')
        return
      }
      pushToast('success', '商机转派申请已提交，待销售总监审批后生效。')
    }

    if (dialogState.type === 'close') {
      const result = submitOpportunityCloseApplications(
        [dialogState.item.id],
        currentUser?.name || '当前用户',
        closeReason.trim() || '阶段暂缓，申请关闭商机。',
      )
      if (result.createdCount === 0) {
        pushToast('warning', '当前商机已存在待审批关闭申请，或当前状态无法提交。')
        return
      }
      pushToast('success', '商机关闭申请已提交，待销售总监审批后生效。')
    }

    setDialogState(null)
  }

  const openChangeSolutionDialog = () => {
    setActiveTab('solution')
    setEditSolutionId(
      opportunity.solutionId
      || solutionOptions.find((item) => item.name === getOpportunitySolutionName(opportunity))?.id
      || '',
    )
    setChangeSolutionOpen(true)
  }

  const closeChangeSolutionDialog = () => {
    setChangeSolutionOpen(false)
  }

  const submitChangeSolution = () => {
    if (!selectedEditSolution) {
      pushToast('warning', '请先选择解决方案。')
      return
    }

    const nextOpportunityName = buildOpportunityName(opportunity.customerName || '', selectedEditSolution.name)
    const quantity = Number(opportunity.products[0]?.quantity || 1)
    const safeQuantity = !Number.isNaN(quantity) && quantity > 0 ? quantity : 1
    const baseAmount = selectedEditSolutionProducts.reduce((sum, item) => sum + item.unitPrice, 0)

    patchOpportunity(opportunity.id, {
      opportunityName: nextOpportunityName || opportunity.opportunityName,
      solutionId: selectedEditSolution.id,
      solutionName: selectedEditSolution.name,
      productName: selectedEditSolution.name,
      products: buildOpportunityProductRowsFromSolution(selectedEditSolution, safeQuantity),
      expectedAmount: baseAmount > 0 ? baseAmount : opportunity.expectedAmount,
    })
    setChangeSolutionOpen(false)
    pushToast('success', '解决方案已更新。')
  }

  const currentSolutionIdText = currentSolution?.id || opportunity.solutionId || '未关联'
  const currentSolutionNameText = getOpportunitySolutionName(opportunity)
  const solutionProductIds = currentSolution?.productIds.join(' / ') || opportunity.products.map((item) => item.id).join(' / ') || '未填写'
  const solutionProductNames = currentSolution ? getSolutionProductSummary(currentSolution) : opportunity.products.map((item) => item.productName).join(' / ') || '未填写'
  const latestOpportunityProgressSummary = sortedRecords[0]?.summary || '未填写'
  const opportunityAnalysisItems = [
    { label: '商机等级', value: getOpportunityLevelText(customerLead?.level) },
    { label: '商机进展总结', value: latestOpportunityProgressSummary, full: true },
    { label: '商机需求业务场景', value: customerLead?.scenario || currentSolution?.applicationScenario || '未填写', full: true },
  ]
  const opportunityTeamItems = currentSolutionProducts.length > 0
    ? currentSolutionProducts.map((item) => ({
      id: item.id,
      productName: item.moduleName,
      ownerName: item.versions[0]?.owner || '未设置',
    }))
    : opportunity.products.map((item) => ({
      id: item.id,
      productName: item.productName,
      ownerName: '未设置',
    }))
  const changeRecords = [
    {
      id: `opportunity-created-${opportunity.id}`,
      time: opportunity.createdAt,
      operator: opportunity.ownerName || currentUser?.name || '系统',
      content: '创建商机',
    },
    ...opportunity.followRecords.flatMap((record) => (
      record.history.map((item) => ({
        id: item.id,
        time: item.changedAt,
        operator: item.operator || record.operator || '系统',
        content: `${item.description}${record.title ? `（${record.title}）` : ''}`,
      }))
    )),
  ].sort((left, right) => new Date(right.time).getTime() - new Date(left.time).getTime())

  return (
    <div className="opportunity-detail-page">
      <section className="detail-summary-card">
        <div className="detail-summary-main">
          <div className="detail-summary-copy">
            <div className="detail-summary-title-row">
              <h1>{opportunity.opportunityName}</h1>
              <span className="status-badge status-following">{getOpportunityStageText(opportunity.stage)}</span>
            </div>
            <div className="detail-summary-meta">
              <span>客户：{opportunity.customerName}</span>
              <span className="detail-divider-dot" />
              <span>负责人：{getOpportunityOwnerText(opportunity.ownerName, opportunity.pendingOwnerName || '')}</span>
            </div>
          </div>
        </div>
        <div className="detail-summary-actions opportunity-summary-actions" hidden>
          <button type="button" className="secondary-btn" onClick={() => navigate(OPPORTUNITY_MY_ROUTE)}>返回列表</button>
          <button type="button" className="secondary-btn" onClick={() => openDialog({ type: 'transfer', item: opportunity })}>转派</button>
          <button type="button" className="secondary-btn danger-btn" onClick={() => openDialog({ type: 'close', item: opportunity })}>关闭</button>
        </div>
      </section>

      <div className="detail-tabs">
        <button type="button" className={`detail-tab ${activeTab === 'company' ? 'is-active' : ''}`} onClick={() => setActiveTab('company')}>公司信息</button>
        <button type="button" className={`detail-tab ${activeTab === 'solution' ? 'is-active' : ''}`} onClick={() => setActiveTab('solution')}>解决方案</button>
        <button type="button" className={`detail-tab ${activeTab === 'analysis' ? 'is-active' : ''}`} onClick={() => setActiveTab('analysis')}>商机分析</button>
        <button type="button" className={`detail-tab ${activeTab === 'team' ? 'is-active' : ''}`} onClick={() => setActiveTab('team')}>人员团队</button>
        <button type="button" className={`detail-tab ${activeTab === 'follow' ? 'is-active' : ''}`} onClick={() => setActiveTab('follow')}>跟进动态</button>
        <button type="button" className={`detail-tab ${activeTab === 'change' ? 'is-active' : ''}`} onClick={() => setActiveTab('change')}>变更记录</button>
      </div>

      <div className="detail-tab-panel">
        {activeTab === 'company' ? (
          <div className="detail-side-column opportunity-basic-stack">
              <div className="detail-insight-card">
                <div className="detail-section-title">
                  <span>公司基础信息</span>
                </div>
                <div className="detail-insight-grid">
                  <InsightItem label="公司名称" value={opportunity.customerName || '未填写'} />
                  <InsightItem label="联系人姓名" value={customerLead?.name || '未填写'} />
                  <InsightItem label="联系人手机号" value={customerLead?.phone || '未填写'} />
                  <InsightItem label="联系人微信号" value={customerLead?.wechatId || '未填写'} />
                  <InsightItem label="获客平台" value={customerLead?.trafficPlatform || '未填写'} />
                  <InsightItem label="获客渠道" value={customerLead?.acquisitionChannel || '未填写'} />
                  <InsightItem label="行业分类" value={customerLead?.industry || '未填写'} />
                </div>
              </div>
          </div>
        ) : activeTab === 'analysis' ? (
          <div className="detail-side-column opportunity-basic-stack">
            <div className="detail-insight-card">
              <div className="detail-section-title">
                <span>商机分析</span>
              </div>
              <div className="detail-insight-grid">
                {opportunityAnalysisItems.map((item) => (
                  item.full
                    ? <DetailTextItem key={item.label} label={item.label} value={item.value} />
                    : <InsightItem key={item.label} label={item.label} value={item.value} />
                ))}
              </div>
            </div>
          </div>
        ) : activeTab === 'team' ? (
          <div className="detail-side-column opportunity-basic-stack">
            <div className="detail-report-card">
              <div className="detail-section-title">
                <span>人员团队</span>
              </div>
              <div className="customer-team-item">
                <div className="customer-team-grid">
                  <div className="customer-team-role">
                    <span>客户销售</span>
                    <strong>{customerLead?.customerOwnerName || '未填写'}</strong>
                  </div>
                  <div className="customer-team-role">
                    <span>商机负责人</span>
                    <strong>{getOpportunityOwnerText(opportunity.ownerName, opportunity.pendingOwnerName || '')}</strong>
                  </div>
                  <div className="customer-team-role customer-team-role-full">
                    <span>解决方案团队</span>
                    {opportunityTeamItems.length > 0 ? (
                      opportunityTeamItems.map((item) => (
                        <p key={item.id}>
                          {item.productName}：{item.ownerName}
                        </p>
                      ))
                    ) : (
                      <p>产品：对应的产品负责人</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'solution' ? (
          <div className="detail-side-column opportunity-basic-stack">
            <div className="detail-insight-card">
              <div className="detail-section-header">
                <div className="detail-section-title">
                  <span>解决方案</span>
                </div>
                <div className="detail-card-actions">
                  <button type="button" className="secondary-btn" onClick={openChangeSolutionDialog}>
                    <RefreshCcw size={16} />
                    更换解决方案
                  </button>
                </div>
              </div>
              <div className="detail-insight-grid">
                <InsightItem label="解决方案 ID" value={currentSolutionIdText} />
                <InsightItem label="解决方案名称" value={currentSolutionNameText} />
                <DetailTextItem label="产品 ID 列表" value={solutionProductIds} />
                <DetailTextItem label="组合产品" value={solutionProductNames} />
                <DetailTextItem label="方案内容描述" value={currentSolution?.applicationScenario || '未填写'} />
              </div>
            </div>
          </div>
        ) : activeTab === 'follow' ? (
          <section className="detail-timeline-card">
            <div className="detail-timeline-header">
              <div className="detail-section-title">
                <Clock3 size={18} />
                <span>跟进动态</span>
              </div>
              <div className="detail-timeline-actions">
                <div className="detail-sync-meta">
                  <span>最近更新：{formatServerTimestamp(opportunity.updatedAt, SERVER_NOW)}</span>
                </div>
                <div className="detail-view-switch">
                  <button type="button" className={detailViewMode === 'summary' ? 'is-active' : ''} onClick={() => setDetailViewMode('summary')}>AI 总结</button>
                  <button type="button" className={detailViewMode === 'raw' ? 'is-active' : ''} onClick={() => setDetailViewMode('raw')}>原始记录</button>
                </div>
                <button type="button" className="secondary-btn" onClick={() => setHistoryRecordId(sortedRecords[0]?.id ?? null)}>
                  <History size={16} />
                  历史记录
                </button>
              </div>
            </div>

            <div className="timeline-list">
              {sortedRecords.length === 0 && (
                <div className="timeline-empty-panel">
                  <strong>暂无跟进记录</strong>
                  <p>当前还没有同步或人工写入的跟进动态。</p>
                </div>
              )}
              {sortedRecords.map((record) => {
                const expanded = expandedRecordIds.includes(record.id) || detailViewMode === 'raw'
                const rawEntries = expanded ? record.rawEntries : record.rawEntries.slice(0, 4)
                return (
                  <article key={record.id} className="timeline-item">
                    <div className="timeline-marker">
                      <span className={`timeline-marker-dot is-${record.source}`} />
                    </div>
                    <div className="timeline-card">
                      <div className="timeline-card-header">
                        <div className="timeline-title-wrap">
                          <span className={`timeline-source-tag is-${record.source}`}>{record.source === 'system' ? 'System Sync' : 'Human'}</span>
                          <span className="timeline-title">{record.title}</span>
                        </div>
                        <div className="timeline-header-right">
                          <button type="button" className="timeline-history-btn" onClick={() => setHistoryRecordId(record.id)}>
                            <FileClock size={14} />
                            历史记录
                          </button>
                          <span className="timeline-time">{formatServerTimestamp(record.eventTime, SERVER_NOW)}</span>
                        </div>
                      </div>

                      {detailViewMode === 'summary' && (
                        <div className="timeline-summary-box">
                          <span className="timeline-summary-label">AI 总结</span>
                          <div className="timeline-summary-copy">{record.summary || '暂无 AI 摘要'}</div>
                        </div>
                      )}

                      <div className="timeline-content-box">
                        <div className="timeline-content-copy">{record.content || '暂无原始记录'}</div>

                        {record.attachments.length > 0 && (
                          <div className="timeline-attachment-row">
                            {record.attachments.map((attachment) => (
                              <span key={attachment.id} className="timeline-attachment-chip">
                                <Upload size={12} />
                                {attachment.name}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="timeline-raw-list">
                          {rawEntries.length === 0 && <div className="timeline-empty-state">暂无原始聊天记录</div>}
                          {rawEntries.map((entry) => (
                            <div key={entry.id} className="timeline-raw-entry">
                              <span className="timeline-raw-time">【{formatMessageTime(entry.time)}】</span>
                              <span className="timeline-raw-speaker">{entry.speaker}：</span>
                              <span>{entry.content}</span>
                            </div>
                          ))}
                        </div>

                        {record.rawEntries.length > 4 && detailViewMode !== 'raw' && (
                          <button type="button" className="timeline-expand-btn" onClick={() => toggleRecordExpand(record.id)}>
                            {expanded ? '收起原始记录' : `展开全部（${record.rawEntries.length}条）`}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ) : (
          <div className="detail-tab-panel detail-tab-panel-narrow">
            <div className="detail-report-card">
              <div className="detail-section-title">
                <History size={18} />
                <span>变更记录</span>
              </div>
              {changeRecords.length > 0 ? (
                <div className="product-change-list">
                  {changeRecords.map((item) => (
                    <article key={item.id} className="product-change-item">
                      <div className="product-change-grid">
                        <div className="product-change-field">
                          <span>时间</span>
                          <strong>{formatServerTimestamp(item.time, SERVER_NOW)}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>更新人</span>
                          <strong>{item.operator}</strong>
                        </div>
                        <div className="product-change-field product-change-field-full">
                          <span>更新内容</span>
                          <strong>{item.content}</strong>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="table-empty">
                  <strong>暂无变更记录</strong>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={changeSolutionOpen}
        title="更换解决方案"
        onClose={closeChangeSolutionDialog}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={closeChangeSolutionDialog}>取消</button>
            <button type="button" className="primary-btn" onClick={submitChangeSolution}>确认更换</button>
          </>
        )}
      >
        <div className="dialog-form-stack">
          <div className="dialog-intro-card">请选择当前产品矩阵下已有的解决方案，确认后会同步更新商机名称和组合产品。</div>
          <label className="field-block compact">
            <span className="field-label">当前解决方案</span>
            <input value={`${currentSolutionIdText} | ${currentSolutionNameText}`} readOnly />
          </label>
          <label className="field-block compact">
            <span className="field-label required">目标解决方案</span>
            <select value={editSolutionId} onChange={(event) => setEditSolutionId(event.target.value)}>
              <option value="">请选择解决方案</option>
              {solutionOptions.map((item) => (
                <option key={item.id} value={item.id}>{item.id} | {item.name}</option>
              ))}
            </select>
          </label>
          <label className="field-block full-span">
            <span className="field-label">目标组合产品</span>
            <div className="dialog-intro-card">
              <p className="scenario-text-block">
                {selectedEditSolution
                  ? getSolutionProductSummary(selectedEditSolution)
                  : '选择目标解决方案后自动展示组合产品'}
              </p>
            </div>
          </label>
        </div>
      </Dialog>

      <Dialog
        open={dialogState !== null}
        title={
          dialogState?.type === 'transfer'
              ? '转派商机'
              : '关闭商机'
        }
        onClose={() => setDialogState(null)}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogState(null)}>取消</button>
            <button type="button" className={`primary-btn ${dialogState?.type === 'close' ? 'danger-btn' : ''}`} onClick={submitDialog}>
              确定
            </button>
          </>
        )}
      >
        {dialogState?.type === 'transfer' && (
          <div className="dialog-form-stack">
            <div className="dialog-intro-card">将商机“{dialogState.item.opportunityName}”转派给新的销售负责人。</div>
            <div className="dialog-intro-card">提交后需销售总监审批，通过后才会正式完成转派。</div>
            <label className="field-block compact">
              <span className="field-label">目标销售</span>
              <select value={transferOwner} onChange={(event) => setTransferOwner(event.target.value)}>
                <option value="">请选择</option>
                {salesOptions.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          </div>
        )}

        {dialogState?.type === 'close' && (
          <div className="dialog-form-stack">
            <div className="dialog-intro-card">提交后需销售总监审批，通过后该商机会保留详情，但不会继续在商机流程中推进。</div>
            <label className="field-block compact">
              <span className="field-label">关闭原因</span>
              <textarea value={closeReason} onChange={(event) => setCloseReason(event.target.value)} rows={4} />
            </label>
          </div>
        )}

      </Dialog>

      <Dialog
        open={historyRecord !== null}
        title="跟进历史记录"
        onClose={() => setHistoryRecordId(null)}
        panelClassName="dialog-panel-sm detail-history-panel"
        bodyClassName="detail-history-body"
        footer={<button type="button" className="primary-btn" onClick={() => setHistoryRecordId(null)}>关闭</button>}
      >
        <div className="detail-history-list">
          {historyRecord?.history.length
            ? historyRecord.history.map((item) => (
              <div key={item.id} className="detail-history-item">
                <div className="detail-history-time">{formatServerTimestamp(item.changedAt, SERVER_NOW)}</div>
                <div className="detail-history-copy">{item.operator}：{item.description}</div>
              </div>
            ))
            : <div className="timeline-empty-state">暂无变更记录</div>}
        </div>
      </Dialog>
    </div>
  )

  function toggleRecordExpand(recordId: string) {
    setExpandedRecordIds((prev) => prev.includes(recordId) ? prev.filter((item) => item !== recordId) : [...prev, recordId])
  }
}

function InsightItem({ label, value }: { label: string, value: string }) {
  return (
    <div className="detail-insight-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function DetailTextItem({ label, value }: { label: string, value: string }) {
  return (
    <div className="detail-insight-item detail-insight-item-full">
      <span>{label}</span>
      <strong className="detail-insight-text">{value}</strong>
    </div>
  )
}

function getOpportunityOwnerText(ownerName: string, pendingOwnerName: string) {
  if (ownerName) {
    return ownerName
  }
  if (pendingOwnerName) {
    return pendingOwnerName
  }
  return '未设置'
}

function getOpportunityLevelText(level?: LeadItem['level']) {
  if (!level) {
    return '未填写'
  }
  return `${level}级`
}

function formatMessageTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function buildOpportunityName(companyName: string, productLine: string) {
  if (!companyName || !productLine) {
    return ''
  }
  return `${companyName}${productLine}商机`
}

function buildOpportunityProductRowsFromSolution(
  solution: ProductSolutionRecord,
  quantity = 1,
) {
  const products = getSolutionProducts(solution)

  if (products.length <= 1) {
    const product = products[0]
    const safeUnitPrice = product?.unitPrice ?? 0
    const safeTotalPrice = safeUnitPrice * quantity
    return [
      {
        id: product?.id || solution.id,
        productName: product?.moduleName || solution.name,
        spec: product ? `${product.platform} / ${product.cpuModel} / ${product.memorySpec}` : '解决方案定制版',
        unitPrice: safeUnitPrice,
        quantity,
        totalPrice: safeTotalPrice,
      },
    ]
  }

  return products.map((product) => ({
    id: product.id,
    productName: product.moduleName,
    spec: `${product.platform} / ${product.cpuModel} / ${product.memorySpec}`,
    unitPrice: product.unitPrice,
    quantity: 1,
    totalPrice: product.unitPrice,
  }))
}
