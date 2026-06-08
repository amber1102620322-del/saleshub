import { useEffect, useMemo, useState } from 'react'
import { Clock3, FileClock, History, Plus, Upload } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { MARKETING_CUSTOMER_LIST_ROUTE, OPPORTUNITY_MY_ROUTE, getOpportunityDetailRoute } from '@/constants/routes'
import { readStoredProductRecords } from '@/data/productMatrix'
import { getSolutionProducts, readStoredProductSolutions } from '@/data/productSolutions'
import { useAppStore } from '@/store/useAppStore'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'
import {
  buildCooperationHistory,
  buildCustomerProjects,
  getCustomerSalesName,
} from '@/utils/customer'
import { getOpportunitySolutionName, getOpportunityStageText } from '@/utils/opportunity'
import type { LeadItem, OpportunityItem } from '@/types/app'

type FollowForm = {
  summary: string
  content: string
}

type DetailViewMode = 'summary' | 'raw'

type CustomerDetailTab = 'basic' | 'analysis' | 'lead' | 'team' | 'opportunity' | 'project' | 'follow' | 'change'

export default function CustomerDetailPage() {
  const navigate = useNavigate()
  const { customerId } = useParams()
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const patchLead = useAppStore((state) => state.patchLead)
  const pushToast = useAppStore((state) => state.pushToast)
  const opportunityRecords = useAppStore((state) => state.opportunities)

  const [followDialogOpen, setFollowDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<CustomerDetailTab>('basic')
  const [followForm, setFollowForm] = useState<FollowForm>({ summary: '', content: '' })
  const [detailViewMode, setDetailViewMode] = useState<DetailViewMode>('summary')
  const [expandedRecordIds, setExpandedRecordIds] = useState<string[]>([])
  const [selectedFollowOpportunityId, setSelectedFollowOpportunityId] = useState('all')

  const customer = useMemo(
    () => leads.find((item) => item.id === Number(customerId) && customerLeadIds.includes(item.id)),
    [customerId, customerLeadIds, leads],
  )

  const cooperationHistory = useMemo(() => customer ? buildCooperationHistory(customer) : [], [customer])
  const productRecords = useMemo(() => readStoredProductRecords(), [])
  const solutionRecords = useMemo(() => readStoredProductSolutions(), [])
  const opportunities = useMemo(
    () => opportunityRecords.filter((item) => item.customerId === customer?.id),
    [customer?.id, opportunityRecords],
  )
  const projects = useMemo(() => customer ? buildCustomerProjects(customer) : [], [customer])
  const canViewCustomerDetail = !!customer && (isDirectorTestView || (customer.customerBelongStatus === 'assigned' && customer.customerOwnerName === currentUser?.name))
  const leadSourceItems = [
    { label: '原始跟进人', value: customer.owner || '未填写' },
    { label: '共享人员', value: customer.sharedUsers.length > 0 ? customer.sharedUsers.join('、') : '未设置' },
    { label: '获客渠道', value: customer.acquisitionChannel || '未填写' },
    { label: '流量平台', value: customer.trafficPlatform || '未填写' },
    { label: '获客账号', value: customer.acquisitionAccount || '未填写' },
    { label: '业务场景', value: customer.scenario || '未填写', full: true },
    { label: '创建时间', value: formatServerTimestamp(customer.createdAt, SERVER_NOW), full: true },
  ]
  const teamSummary = useMemo(
    () => buildCustomerTeamSummary(customer, opportunities, solutionRecords, productRecords),
    [customer, opportunities, solutionRecords, productRecords],
  )
  const changeRecords = useMemo(() => {
    if (!customer) {
      return []
    }

    const createdRecord = {
      id: `customer-created-${customer.id}`,
      time: customer.createdAt,
      operator: customer.owner || customer.customerOwnerName || currentUser?.name || '系统',
      content: '创建客户',
    }

    const historyRecords = customer.followRecords.flatMap((record) => (
      record.history.map((item) => ({
        id: item.id,
        time: item.changedAt,
        operator: item.operator || record.operator || '系统',
        content: `${item.description}${record.title ? `（${record.title}）` : ''}`,
      }))
    ))

    return [createdRecord, ...historyRecords].sort(
      (left, right) => new Date(right.time).getTime() - new Date(left.time).getTime(),
    )
  }, [currentUser?.name, customer])
  const followRecords = useMemo(
    () => customer.followRecords
      .slice()
      .sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime()),
    [customer.followRecords],
  )
  const followOpportunityOptions = useMemo(
    () => opportunities.map((item) => ({
      id: item.id,
      label: item.opportunityName || getOpportunitySolutionName(item) || `商机${item.id}`,
      keywords: Array.from(new Set([
        item.opportunityName,
        getOpportunitySolutionName(item),
        ...item.products.map((product) => product.productName),
      ].filter(Boolean))),
    })),
    [opportunities],
  )
  const followRecordsWithOpportunity = useMemo(
    () => followRecords.map((record) => {
      const matchedOpportunity = getMatchedOpportunityOption(record, followOpportunityOptions)
      return {
        ...record,
        relatedOpportunityId: matchedOpportunity?.id ?? '',
        relatedOpportunityName: matchedOpportunity?.label ?? '未关联商机',
      }
    }),
    [followOpportunityOptions, followRecords],
  )
  const visibleFollowRecords = useMemo(
    () => (
      selectedFollowOpportunityId === 'all'
        ? followRecordsWithOpportunity
        : followRecordsWithOpportunity.filter((record) => record.relatedOpportunityId === selectedFollowOpportunityId)
    ),
    [followRecordsWithOpportunity, selectedFollowOpportunityId],
  )

  useEffect(() => {
    document.title = '客户详情 - AI营销管理平台'
  }, [])

  useEffect(() => {
    setActiveTab('basic')
  }, [customer?.id])

  useEffect(() => {
    setDetailViewMode('summary')
    setExpandedRecordIds([])
  }, [customer?.id])

  useEffect(() => {
    setSelectedFollowOpportunityId('all')
  }, [customer?.id])

  if (!customer) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>客户详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>未找到对应客户</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(MARKETING_CUSTOMER_LIST_ROUTE)}>返回客户列表</button>
        </div>
      </section>
    )
  }

  if (!canViewCustomerDetail) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>客户详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>当前视角无权查看该客户详情。</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(MARKETING_CUSTOMER_LIST_ROUTE)}>返回客户列表</button>
        </div>
      </section>
    )
  }

  const companyAssessment = customer.researchReport ? getCompanyAssessment(customer.researchReport) : null
  const customerAnalysisItems = [
    { label: '客户状态', value: getStatusText(customer.status) },
    { label: '客户销售', value: getCustomerSalesName(customer) },
    { label: '需求业务场景信息', value: customer.scenario || '未填写' },
  ]
  const customerReportItems = [
    { label: '统一社会信用代码', value: customer.researchReport?.industrialCommercial.creditCode || '未生成' },
    { label: '法定代表人', value: customer.researchReport?.industrialCommercial.legalRepresentative || '未生成' },
    { label: '注册资本', value: customer.researchReport?.industrialCommercial.registeredCapital || '未生成' },
    { label: '成立日期', value: customer.researchReport?.industrialCommercial.establishedDate || '未生成' },
    { label: '经营范围', value: customer.researchReport?.industrialCommercial.businessScope || '未生成' },
    { label: '所属行业', value: customer.industry || '未填写' },
    { label: '所在地区', value: customer.researchReport?.industrialCommercial.registeredAddress || '未生成' },
    { label: '企业规模', value: customer.researchReport?.operations.companySize || '未生成' },
    { label: '参保人数', value: customer.researchReport?.operations.insuredCount || '未生成' },
  ]

  const handleWriteFollow = () => {
    if (!followForm.summary.trim() && !followForm.content.trim()) {
      pushToast('warning', '请填写跟进内容。')
      return
    }

    const now = new Date().toISOString()
    const nextRecordId = `customer-follow-${Date.now()}`
    patchLead(customer.id, {
      followRecords: [
        {
          id: nextRecordId,
          source: 'manual',
          type: 'note',
          title: '客户跟进记录',
          eventTime: now,
          operator: currentUser?.name || '当前用户',
          summary: followForm.summary.trim() || followForm.content.trim(),
          content: followForm.content.trim() || followForm.summary.trim(),
          rawEntries: [
            {
              id: `customer-follow-raw-${Date.now()}`,
              time: now,
              speaker: currentUser?.name || '当前用户',
              content: followForm.content.trim() || followForm.summary.trim(),
            },
          ],
          attachments: [],
          history: [
            {
              id: `customer-follow-history-${Date.now()}`,
              changedAt: now,
              operator: currentUser?.name || '当前用户',
              description: '新增客户跟进记录。',
            },
          ],
        },
        ...customer.followRecords,
      ],
      customerImportedFollowRecordIds: customer.customerImportedFollowRecordIds === undefined
        ? undefined
        : [nextRecordId, ...customer.customerImportedFollowRecordIds],
      rawChatProgress: followForm.content.trim() || customer.rawChatProgress,
    })
    pushToast('success', '跟进记录已新增。')
    setFollowDialogOpen(false)
    setFollowForm({ summary: '', content: '' })
  }

  const handleCreateOpportunityEntry = () => {
    navigate(OPPORTUNITY_MY_ROUTE, {
      state: {
        openCreateDialog: true,
        customerId: customer.id,
      },
    })
  }

  const toggleRecordExpand = (recordId: string) => {
    setExpandedRecordIds((current) => (
      current.includes(recordId)
        ? current.filter((item) => item !== recordId)
        : [...current, recordId]
    ))
  }

  return (
    <div className="lead-detail-page customer-detail-page">
      <section className="detail-summary-card">
        <div className="detail-summary-main">
          <div className="detail-summary-copy">
            <div className="detail-summary-title-row">
              <h1>{customer.company || customer.name || '未命名客户'}</h1>
            </div>
            <div className="detail-summary-meta">
              <span>客户ID：KH{`${customer.id}`.padStart(4, '0')}</span>
              <span className="detail-divider-dot" />
              <span>{customer.name || '未填写联系人'}</span>
              <span className="detail-divider-dot" />
              <span>{customer.phone}</span>
              <span className="detail-divider-dot" />
              <span>客户销售：{getCustomerSalesName(customer)}</span>
            </div>
          </div>
        </div>
        <div className="detail-summary-actions">
          <button type="button" className="secondary-btn" onClick={() => setFollowDialogOpen(true)}>
            <Clock3 size={16} />
            写跟进
          </button>
          <button type="button" className="primary-btn" onClick={handleCreateOpportunityEntry}>
            <Plus size={16} />
            新增商机
          </button>
        </div>
      </section>

      <div className="detail-tabs">
        <button type="button" className={`detail-tab ${activeTab === 'basic' ? 'is-active' : ''}`} onClick={() => setActiveTab('basic')}>基本信息</button>
        <button type="button" className={`detail-tab ${activeTab === 'opportunity' ? 'is-active' : ''}`} onClick={() => setActiveTab('opportunity')}>商机列表</button>
        <button type="button" className={`detail-tab ${activeTab === 'project' ? 'is-active' : ''}`} onClick={() => setActiveTab('project')}>项目列表</button>
        <button type="button" className={`detail-tab ${activeTab === 'follow' ? 'is-active' : ''}`} onClick={() => setActiveTab('follow')}>跟进动态</button>
        <button type="button" className={`detail-tab ${activeTab === 'analysis' ? 'is-active' : ''}`} onClick={() => setActiveTab('analysis')}>客户分析</button>
        <button type="button" className={`detail-tab ${activeTab === 'team' ? 'is-active' : ''}`} onClick={() => setActiveTab('team')}>人员团队</button>
        <button type="button" className={`detail-tab ${activeTab === 'change' ? 'is-active' : ''}`} onClick={() => setActiveTab('change')}>变更记录</button>
      </div>

      {activeTab === 'basic' && (
        <div className="detail-tab-panel detail-tab-panel-narrow">
          <div className="detail-side-column opportunity-basic-stack">
            <section className="detail-insight-card customer-tab-card">
              <div className="detail-section-title">
                <span>公司基础信息</span>
              </div>
              <div className="detail-insight-grid">
                <InsightItem label="公司名称" value={customer.company || '未填写'} />
                <InsightItem label="联系人姓名" value={customer.name || '未填写'} />
                <InsightItem label="联系人手机号" value={customer.phone || '未填写'} />
                <InsightItem label="联系人微信号" value={customer.wechatId || '未填写'} />
                <InsightItem label="获客平台" value={customer.trafficPlatform || '未填写'} />
                <InsightItem label="获客渠道" value={customer.acquisitionChannel || '未填写'} />
                <InsightItem label="行业分类" value={customer.industry || '未填写'} />
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'analysis' && (
        <div className="detail-tab-panel detail-tab-panel-narrow">
          <div className="detail-side-column opportunity-basic-stack">
            <div className="detail-insight-card customer-tab-card">
              <div className="detail-section-title">
                <span>客户分析</span>
              </div>
              <div className="detail-insight-grid">
                {customerAnalysisItems.map((item) => (
                  <InsightItem key={item.label} label={item.label} value={item.value} />
                ))}
              </div>
            </div>

            <div className="detail-report-card customer-tab-card">
              <div className="detail-section-title">
                <FileClock size={18} />
                <span>反查报告</span>
              </div>
              <div className="detail-report-assessment">
                {companyAssessment ? (
                  <>
                    <span className={`detail-report-assessment-badge is-${companyAssessment.grade.toLowerCase()}`}>
                      {`反查报告评级 ${companyAssessment.grade}级`}
                    </span>
                    <span>{companyAssessment.summary}</span>
                  </>
                ) : (
                  <>
                    <span className="detail-report-assessment-badge is-pending">反查报告评级 未生成</span>
                    <span>当前尚未生成反查报告，暂无法输出评级结果。</span>
                  </>
                )}
              </div>
              <div className="detail-insight-grid">
                {customerReportItems.map((item) => (
                  <InsightItem key={item.label} label={item.label} value={item.value} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'lead' && (
        <div className="detail-tab-panel detail-tab-panel-narrow">
          <div className="detail-report-card customer-tab-card">
            <div className="customer-section-head">
              <div className="customer-fold-copy">
                <strong>线索信息</strong>
                <span>展示客户对应的线索来源与历史转化信息</span>
              </div>
              <span className="count-tag">客户来源于线索同步</span>
            </div>
            <div className="customer-panel-section">
              <div className="detail-section-title">
                <span>线索来源信息</span>
              </div>
              <div className="detail-insight-grid">
                {leadSourceItems.map((item) => (
                  item.full
                    ? <DetailTextItem key={item.label} label={item.label} value={item.value} />
                    : <InsightItem key={item.label} label={item.label} value={item.value} />
                ))}
              </div>
            </div>

            <div className="customer-panel-section">
              <div className="customer-section-head">
                <div className="detail-section-title">
                  <span>合作历史</span>
                </div>
                <span className="count-tag">共 {cooperationHistory.length} 条</span>
              </div>
              {cooperationHistory.length === 0 && (
                <div className="detail-report-empty">
                  <strong>暂无合作历史</strong>
                  <p>当前客户还没有沉淀可展示的合作历史记录。</p>
                </div>
              )}
              {cooperationHistory.length > 0 && (
                <div className="customer-history-list">
                  {cooperationHistory.map((item) => (
                    <article key={item.id} className="customer-history-item">
                      <div className="customer-history-head">
                        <strong>{item.title}</strong>
                        <span>{formatServerTimestamp(item.time, SERVER_NOW)}</span>
                      </div>
                      <p>{item.description}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'team' && (
        <div className="detail-tab-panel detail-tab-panel-narrow">
          <div className="detail-side-column opportunity-basic-stack">
            <section className="detail-insight-card customer-tab-card">
              <div className="detail-section-title">
                <span>客户团队</span>
              </div>
              <div className="detail-insight-grid">
                <InsightItem label="线索跟进人" value={teamSummary.leadOwnerName} />
                <InsightItem label="客户销售" value={teamSummary.customerSalesName} />
              </div>
            </section>

            <section className="detail-report-card customer-tab-card">
              <div className="customer-section-head">
                <div className="customer-fold-copy">
                  <strong>商机协同团队</strong>
                  <span>按商机展示负责人及解决方案团队明细</span>
                </div>
                <span className="count-tag">共 {teamSummary.opportunityTeams.length} 条</span>
              </div>
              <div className="customer-team-list">
                {teamSummary.opportunityTeams.length === 0 && (
                  <div className="detail-report-empty">
                    <strong>暂无商机团队</strong>
                    <p>当前客户下还没有商机，后续新增商机会自动沉淀团队成员。</p>
                  </div>
                )}
                {teamSummary.opportunityTeams.map((item) => (
                  <article key={item.opportunityId} className="customer-team-item">
                    <div className="customer-team-head">
                      <strong>{item.opportunityName}</strong>
                      <span>{item.solutionName}</span>
                    </div>
                    <div className="customer-team-grid">
                      <div className="customer-team-role">
                        <span>商机负责人</span>
                        <strong>{item.opportunityOwnerName}</strong>
                      </div>
                      <div className="customer-team-role customer-team-role-full">
                        <span>解决方案团队</span>
                        {item.solutionTeamDetails.length > 0 ? (
                          item.solutionTeamDetails.map((detail) => (
                            <p key={`${item.opportunityId}-${detail.productId}`}>
                              {detail.productName}：{detail.ownerName}
                            </p>
                          ))
                        ) : (
                          <p>产品：对应的产品负责人</p>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'opportunity' && (
        <div className="detail-tab-panel detail-tab-panel-narrow">
          <div className="detail-report-card">
            <div className="customer-section-head">
              <div className="customer-fold-copy">
                <strong>商机列表</strong>
              </div>
              <span className="count-tag">共 {opportunities.length} 条</span>
            </div>
            <div className="customer-compact-list">
              {opportunities.length === 0 && (
                <div className="detail-report-empty">
                  <strong>暂无商机</strong>
                  <p>当前客户还没有挂载商机，可从此页签直接新增。</p>
                </div>
              )}
              {opportunities.map((item) => (
                <div key={item.id} className="customer-compact-item">
                  <div className="customer-compact-head">
                    <strong>{item.opportunityName}</strong>
                    <span>{getOpportunityStageText(item.stage)}</span>
                  </div>
                  <p>解决方案：{getOpportunitySolutionName(item)}</p>
                  <p>负责人：{item.ownerName}</p>
                  <p>解决方案团队：{getOpportunitySolutionTeamDetail(item, solutionRecords, productRecords).solutionOwnerText}</p>
                  <div className="customer-compact-actions">
                    {canViewOpportunityDetail(item, customer, currentUser?.name || '', isDirectorTestView, solutionRecords, productRecords) ? (
                      <button type="button" className="table-link" onClick={() => navigate(getOpportunityDetailRoute(item.id))}>查看详情</button>
                    ) : (
                      <span className="customer-disabled-action" title="无查看权限">
                        <button type="button" className="table-link" disabled>查看详情</button>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'project' && (
        <div className="detail-tab-panel detail-tab-panel-narrow">
          <div className="detail-report-card">
            <div className="customer-section-head">
              <div className="detail-section-title">
                <span>项目列表</span>
              </div>
              <span className="count-tag">共 {projects.length} 条</span>
            </div>
            <div className="customer-compact-list">
              {projects.length === 0 && (
                <div className="detail-report-empty">
                  <strong>暂无项目数据</strong>
                  <p>当前客户还没有进入项目执行阶段。</p>
                </div>
              )}
              {projects.map((item) => (
                <div key={item.id} className="customer-compact-item">
                  <div className="customer-compact-head">
                    <strong>{item.name}</strong>
                    <span>{item.status}</span>
                  </div>
                  <p>项目经理：{item.manager}</p>
                  <p>当前进度：{item.progress}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'follow' && (
        <div className="detail-tab-panel">
          <section className="detail-timeline-card">
            <div className="detail-timeline-header">
              <div className="detail-section-title">
                <Clock3 size={18} />
                <span>跟进动态</span>
              </div>
              <div className="detail-timeline-actions">
                <span className="count-tag">共 {visibleFollowRecords.length} 条</span>
                <div className="detail-view-switch">
                  <button type="button" className={detailViewMode === 'summary' ? 'is-active' : ''} onClick={() => setDetailViewMode('summary')}>AI 总结</button>
                  <button type="button" className={detailViewMode === 'raw' ? 'is-active' : ''} onClick={() => setDetailViewMode('raw')}>原始记录</button>
                </div>
                <button type="button" className="primary-btn" onClick={() => setFollowDialogOpen(true)}>
                  <Plus size={16} />
                  写跟进
                </button>
              </div>
            </div>
            {followOpportunityOptions.length > 0 && (
              <div className="detail-follow-switch-row">
                <span className="detail-follow-switch-label">切换商机</span>
                <div className="detail-follow-opportunity-switch">
                  <button
                    type="button"
                    className={selectedFollowOpportunityId === 'all' ? 'is-active' : ''}
                    onClick={() => setSelectedFollowOpportunityId('all')}
                  >
                    全部商机
                  </button>
                  {followOpportunityOptions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={selectedFollowOpportunityId === item.id ? 'is-active' : ''}
                      onClick={() => setSelectedFollowOpportunityId(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="timeline-list">
              {visibleFollowRecords.length === 0 && (
                <div className="timeline-empty-panel">
                  <strong>{selectedFollowOpportunityId === 'all' ? '暂无跟进记录' : '当前商机暂无跟进记录'}</strong>
                  <p>{selectedFollowOpportunityId === 'all' ? '当前还没有同步或人工写入的跟进动态。' : '切换其他商机或返回全部商机查看更多跟进动态。'}</p>
                </div>
              )}
              {visibleFollowRecords.map((record) => {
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
                          <span className="timeline-opportunity-label">归属商机</span>
                          {record.relatedOpportunityId ? (
                            <button
                              type="button"
                              className={`timeline-opportunity-chip ${selectedFollowOpportunityId === record.relatedOpportunityId ? 'is-active' : ''}`}
                              onClick={() => setSelectedFollowOpportunityId(record.relatedOpportunityId)}
                            >
                              {record.relatedOpportunityName}
                            </button>
                          ) : (
                            <span className="timeline-opportunity-chip is-muted">{record.relatedOpportunityName}</span>
                          )}
                          <span className={`timeline-source-tag is-${record.source}`}>{record.source === 'system' ? 'System Sync' : 'Human'}</span>
                          <span className="timeline-title">{record.title}</span>
                        </div>
                        <div className="timeline-header-right">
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
                            {expanded ? '收起原始记录' : `展开全部 ${record.rawEntries.length} 条原始记录`}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'change' && (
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

      <Dialog
        open={followDialogOpen}
        title="新增跟进记录"
        onClose={() => setFollowDialogOpen(false)}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setFollowDialogOpen(false)}>取消</button>
            <button type="button" className="primary-btn" onClick={handleWriteFollow}>保存</button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
            <label className="field-block compact full-span">
              <span className="field-label">跟进摘要</span>
              <input value={followForm.summary} onChange={(event) => setFollowForm((prev) => ({ ...prev, summary: event.target.value }))} placeholder="请输入简短摘要" />
            </label>
            <label className="field-block compact full-span">
              <span className="field-label">跟进内容</span>
              <textarea value={followForm.content} onChange={(event) => setFollowForm((prev) => ({ ...prev, content: event.target.value }))} rows={5} placeholder="请输入详细跟进内容" />
            </label>
          </div>
        </div>
      </Dialog>
    </div>
  )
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

function buildCustomerTeamSummary(
  customer: NonNullable<ReturnType<typeof useAppStore.getState>['leads'][number]>,
  opportunities: OpportunityItem[],
  solutionRecords: ReturnType<typeof readStoredProductSolutions>,
  productRecords: ReturnType<typeof readStoredProductRecords>,
) {
  return {
    leadOwnerName: customer.owner || '未填写',
    customerSalesName: getCustomerSalesName(customer),
    opportunityTeams: opportunities.map((item) => ({
      ...getOpportunitySolutionTeamDetail(item, solutionRecords, productRecords),
      opportunityId: item.id,
      opportunityName: item.opportunityName,
      opportunityOwnerName: item.ownerName,
      solutionName: getOpportunitySolutionName(item),
    })),
  }
}

function getOpportunitySolutionTeamDetail(
  opportunity: OpportunityItem,
  solutionRecords: ReturnType<typeof readStoredProductSolutions>,
  productRecords: ReturnType<typeof readStoredProductRecords>,
) {
  const solution = solutionRecords.find((item) => item.id === opportunity.solutionId)
  const products = solution
    ? getSolutionProducts(solution, productRecords)
    : productRecords.filter((item) => opportunity.products.some((product) => product.id === item.id))

  const solutionTeamDetails = products.map((item) => ({
    productId: item.id,
    productName: item.moduleName,
    ownerName: item.versions[0]?.owner || '未设置',
  }))
  const ownerNames = Array.from(new Set(products.flatMap((item) => item.versions[0]?.owner ? [item.versions[0].owner] : [])))

  return {
    solutionOwnerText: ownerNames.length > 0 ? ownerNames.join('、') : '未设置',
    solutionTeamDetails,
  }
}

function getOpportunityTeamMembers(
  opportunity: OpportunityItem,
  customer: NonNullable<ReturnType<typeof useAppStore.getState>['leads'][number]>,
  solutionRecords: ReturnType<typeof readStoredProductSolutions>,
  productRecords: ReturnType<typeof readStoredProductRecords>,
) {
  const solutionTeamDetail = getOpportunitySolutionTeamDetail(opportunity, solutionRecords, productRecords)
  const members = [
    customer.owner,
    customer.customerOwnerName || '',
    opportunity.ownerName,
    ...solutionTeamDetail.solutionTeamDetails.map((item) => item.ownerName),
  ].filter((item) => item && item !== '未设置')

  return Array.from(new Set(members))
}

function canViewOpportunityDetail(
  opportunity: OpportunityItem,
  customer: NonNullable<ReturnType<typeof useAppStore.getState>['leads'][number]>,
  currentUserName: string,
  isDirectorTestView: boolean,
  solutionRecords: ReturnType<typeof readStoredProductSolutions>,
  productRecords: ReturnType<typeof readStoredProductRecords>,
) {
  if (isDirectorTestView) {
    return true
  }
  if (!currentUserName) {
    return false
  }
  return getOpportunityTeamMembers(opportunity, customer, solutionRecords, productRecords).includes(currentUserName)
}

function getMatchedOpportunityOption(
  record: LeadItem['followRecords'][number],
  options: Array<{ id: string, label: string, keywords: string[] }>,
) {
  if (options.length === 1) {
    return options[0]
  }

  const searchableText = [
    record.title,
    record.summary,
    record.content,
    ...record.rawEntries.map((item) => item.content),
  ].join(' ').toLowerCase()

  return options.find((item) => item.keywords.some((keyword) => searchableText.includes(keyword.toLowerCase())))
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

function formatMessageTime(value: string) {
  const date = new Date(value)
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  const hour = `${date.getHours()}`.padStart(2, '0')
  const minute = `${date.getMinutes()}`.padStart(2, '0')
  return `${month}-${day} ${hour}:${minute}`
}

function getCompanyAssessment(report: LeadItem['researchReport']) {
  if (!report) {
    return null
  }

  let riskCount = 0
  if (!report.legal.enforcementInfo.includes('暂无')) riskCount += 1
  if (!report.legal.dishonestyInfo.includes('暂无')) riskCount += 2
  if (!report.legal.penaltyInfo.includes('暂无')) riskCount += 1
  if (!['存续', '在业', '正常经营'].includes(report.industrialCommercial.operatingStatus)) riskCount += 1

  if (riskCount === 0) {
    return {
      grade: 'A',
      summary: '经营状态稳定，司法风险较低，建议优先推进商务跟进。',
    } as const
  }

  if (riskCount <= 2) {
    return {
      grade: 'B',
      summary: '存在少量经营或合规风险，建议在推进前补充核验关键信息。',
    } as const
  }

  return {
    grade: 'C',
    summary: '风险信号较多，建议谨慎推进，并先完成法务与资信复核。',
  } as const
}
