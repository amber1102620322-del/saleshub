import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  AlertTriangle,
  Bot,
  Brain,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  FileClock,
  Pencil,
  Upload,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { DetailChangeRecords } from '@/components/common/DetailChangeRecords'
import { DetailHeader } from '@/components/common/DetailHeader'
import { DetailFollowTimeline } from '@/components/common/DetailFollowTimeline'
import { DetailTabs } from '@/components/common/DetailTabs'
import { Dialog } from '@/components/common/Dialog'
import { MARKETING_MY_LEADS_ROUTE, OPPORTUNITY_CONVERSION_ROUTE } from '@/constants/routes'
import { readStoredProductSolutions } from '@/data/productSolutions'
import { useAppStore } from '@/store/useAppStore'
import type { FollowRecord, FollowRecordAttachment, LeadItem, LeadResearchStatus } from '@/types/app'
import { formatServerTimestamp, SERVER_NOW } from '@/utils/date'

type DetailViewMode = 'summary' | 'raw'
type FollowMethod = 'phone' | 'wechat' | 'visit' | 'proposal'
type LeadDetailTab = 'company' | 'research' | 'nurture' | 'follow' | 'change'

type LeadEditFormState = {
  name: string
  phone: string
  wechatId: string
  company: string
  isClosed: boolean
  acquisitionChannel: string
  trafficPlatform: string
  acquisitionAccount: string
  closeReason: string
}

type ProgressFormState = {
  method: FollowMethod | ''
  eventTime: string
  followers: string[]
  remark: string
  attachments: FollowRecordAttachment[]
}

type ConfirmDialogState =
  | { type: 'lead-edit-close' }
  | { type: 'progress-close' }
  | { type: 'delete-record', record: FollowRecord }
  | null

const followMethodOptions: Array<{ value: FollowMethod, label: string }> = [
  { value: 'phone', label: '电话沟通' },
  { value: 'wechat', label: '微信跟进' },
  { value: 'visit', label: '现场拜访' },
  { value: 'proposal', label: '方案发送' },
]

const platformOptions = ['抖音', '视频号', '关系推荐', '内部客户', '百度', '小红书']
const channelOptions = ['展会获客', '官网留资', '渠道转介绍', '企微私域', '销售自拓']

export default function MyLeadDetailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { leadId } = useParams()
  const isMarketingLeadDetailPage = location.pathname.startsWith('/marketing/lead-management/detail/')
  const itemLabel = isMarketingLeadDetailPage ? '线索' : '商机'
  const managementLabel = isMarketingLeadDetailPage ? '我的线索' : '商机管理'
  const leads = useAppStore((state) => state.leads)
  const currentUser = useAppStore((state) => state.currentUser)
  const patchLead = useAppStore((state) => state.patchLead)
  const startLeadResearch = useAppStore((state) => state.startLeadResearch)
  const toggleLeadNurturing = useAppStore((state) => state.toggleLeadNurturing)
  const generateLeadNurtureReport = useAppStore((state) => state.generateLeadNurtureReport)
  const flushLeadResearch = useAppStore((state) => state.flushLeadResearch)
  const pushToast = useAppStore((state) => state.pushToast)
  const reportSectionRef = useRef<HTMLDivElement | null>(null)
  const [detailViewMode, setDetailViewMode] = useState<DetailViewMode>('raw')
  const [activeTab, setActiveTab] = useState<LeadDetailTab>('company')
  const [expandedRecordIds, setExpandedRecordIds] = useState<string[]>([])
  const [editingLeadOpen, setEditingLeadOpen] = useState(false)
  const [editingLeadDirty, setEditingLeadDirty] = useState(false)
  const [writingProgressOpen, setWritingProgressOpen] = useState(false)
  const [writingProgressDirty, setWritingProgressDirty] = useState(false)
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null)
  const [historyRecordId, setHistoryRecordId] = useState<string | null>(null)
  const [syncState, setSyncState] = useState<'idle' | 'loading' | 'failed'>('idle')
  const [syncError, setSyncError] = useState('')
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null)
  const [leadForm, setLeadForm] = useState<LeadEditFormState>({
    name: '',
    phone: '',
    wechatId: '',
    company: '',
    isClosed: false,
    acquisitionChannel: '',
    trafficPlatform: '',
    acquisitionAccount: '',
    closeReason: '',
  })
  const [progressForm, setProgressForm] = useState<ProgressFormState>({
    method: '',
    eventTime: toDatetimeLocalValue(new Date(SERVER_NOW)),
    followers: [],
    remark: '',
    attachments: [],
  })

  const lead = useMemo(
    () => leads.find((item) => item.id === Number(leadId)),
    [leadId, leads],
  )

  const historyRecord = lead?.followRecords.find((item) => item.id === historyRecordId) ?? null
  const editingRecord = lead?.followRecords.find((item) => item.id === editingRecordId) ?? null
  const productSolutions = useMemo(() => readStoredProductSolutions(), [])
  const changeRecords = useMemo(() => {
    if (!lead) {
      return []
    }

    const createdRecord = {
      id: `lead-created-${lead.id}`,
      time: lead.createdAt,
      operator: lead.owner || currentUser?.name || '系统',
      content: `创建${itemLabel}`,
    }

    const historyRecords = lead.followRecords.flatMap((record) => (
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
  }, [currentUser?.name, itemLabel, lead])

  useEffect(() => {
    document.title = isMarketingLeadDetailPage ? '线索详情 - AI营销管理平台' : '商机详情 - AI营销管理平台'
  }, [isMarketingLeadDetailPage])

  useEffect(() => {
    if (!lead) {
      return
    }

    setLeadForm({
      name: lead.name,
      phone: lead.phone,
      wechatId: lead.wechatId || '',
      company: lead.company,
      isClosed: lead.isClosed,
      acquisitionChannel: lead.acquisitionChannel,
      trafficPlatform: lead.trafficPlatform,
      acquisitionAccount: lead.acquisitionAccount,
      closeReason: lead.closeReason,
    })
  }, [lead])

  useEffect(() => {
    setActiveTab('company')
  }, [lead?.id])

  useEffect(() => {
    if (!lead) {
      return undefined
    }

    flushLeadResearch()
    const researchTimer = window.setInterval(() => {
      flushLeadResearch()
    }, 1200)
    const timer = window.setInterval(() => {
      void handleSync('auto')
    }, 15 * 60 * 1000)

    return () => {
      window.clearInterval(timer)
      window.clearInterval(researchTimer)
    }
  }, [flushLeadResearch, lead])

  if (!lead) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>{`${itemLabel}详情`}</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>{`未找到对应${itemLabel}`}</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(isMarketingLeadDetailPage ? MARKETING_MY_LEADS_ROUTE : OPPORTUNITY_CONVERSION_ROUTE)}>{`返回${managementLabel}`}</button>
        </div>
      </section>
    )
  }

  const sortedRecords = lead.followRecords
    .filter((record) => record.rawEntries.length > 0 && (record.type === 'text_sync' || record.type === 'note'))
    .slice()
    .sort((left, right) => new Date(right.eventTime).getTime() - new Date(left.eventTime).getTime())
  const followPersonOptions = useMemo(
    () => Array.from(new Set([
      currentUser?.name || '',
      lead.owner,
    ].filter(Boolean))),
    [currentUser?.name, lead.owner],
  )
  const progressInvalid = !progressForm.method || !progressForm.eventTime || progressForm.followers.length === 0
  const closedBannerVisible = lead.isClosed
  const companyAssessment = lead.researchReport ? getCompanyAssessment(lead.researchReport) : null
  const analysisSummaryItems = [
    { label: '线索跟进人', value: lead.owner || '未分配' },
    { label: '需求业务场景信息', value: lead.scenario || '未填写' },
  ]
  const analysisReportItems = [
    { label: '统一社会信用代码', value: lead.researchReport?.industrialCommercial.creditCode || '未生成' },
    { label: '法定代表人', value: lead.researchReport?.industrialCommercial.legalRepresentative || '未生成' },
    { label: '注册资本', value: lead.researchReport?.industrialCommercial.registeredCapital || '未生成' },
    { label: '成立日期', value: lead.researchReport?.industrialCommercial.establishedDate || '未生成' },
    { label: '经营范围', value: lead.researchReport?.industrialCommercial.businessScope || '未生成' },
    { label: '所属行业', value: lead.industry || '未填写' },
    { label: '所在地区', value: lead.researchReport?.industrialCommercial.registeredAddress || '未生成' },
    { label: '企业规模', value: lead.researchReport?.operations.companySize || '未生成' },
    { label: '参保人数', value: lead.researchReport?.operations.insuredCount || '未生成' },
  ]
  const presaleSolutionItems = productSolutions.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description || '未填写解决方案描述',
  }))
  const researchActionLabel = lead.researchStatus === 'completed'
    ? '重新研究'
    : lead.researchStatus === 'researching'
      ? '研究中'
      : '开启线索研究'
  const nurtureSwitchLabel = lead.nurtureStatus === 'enabled' ? '关闭情感培养' : '开启情感培养'
  const hasNurtureReports = lead.nurtureDailyReports.length > 0

  return (
    <>
      <div className="lead-detail-page">
        {closedBannerVisible && (
          <section className="detail-closed-banner">
            <div className="detail-closed-main">
              <div className="detail-closed-icon">
                <AlertTriangle size={16} />
              </div>
              <div>
                <div className="detail-closed-title">{`该${itemLabel}已关闭跟进`}</div>
                <div className="detail-closed-copy">
                  {lead.closeReason || `当前${itemLabel}已关闭跟进。`}
                  {lead.closedAt && ` 关闭时间：${formatServerTimestamp(lead.closedAt, SERVER_NOW)}`}
                </div>
              </div>
            </div>
            <button type="button" className="detail-banner-action" onClick={() => {
              patchLead(lead.id, { isClosed: false, closeReason: '', closedAt: '' })
              pushToast('success', `${itemLabel}已重新激活。`)
            }}
            >
              重新激活
            </button>
          </section>
        )}

        <DetailHeader
          leading={<span className="detail-summary-id">{`线索 ID ${lead.id}`}</span>}
          title={lead.company || lead.name || `未命名${itemLabel}`}
          metaItems={[
            <span key="contact">{lead.name || '未填写联系人'}</span>,
            <span key="phone">{lead.phone}</span>,
            <span key="date">{`首次接触日期 ${lead.firstContactDate || '未填写'}`}</span>,
          ]}
          actions={(
            <button type="button" className="secondary-btn" onClick={() => {
              setEditingLeadOpen(true)
              setEditingLeadDirty(false)
            }}
            >
              <Pencil size={16} />
              编辑资料
            </button>
          )}
        />

        <DetailTabs
          value={activeTab}
          onChange={(key) => setActiveTab(key as LeadDetailTab)}
          tabs={[
            { key: 'company', label: '客户信息' },
            { key: 'follow', label: '跟进动态' },
            { key: 'change', label: '变更记录' },
          ]}
        />

        {activeTab === 'company' && (
          <div className="detail-tab-panel lead-detail-tab-panel">
            <section className="detail-side-column">
              <div className="detail-insight-card">
                <div className="detail-section-title">
                  <span>客户信息</span>
                </div>
                <div className="detail-insight-grid">
                  <InsightItem label="公司名称" value={lead.company || '未填写'} />
                  <InsightItem label="联系人姓名" value={lead.name || '未填写'} />
                  <InsightItem label="联系人手机号" value={lead.phone || '未填写'} />
                  <InsightItem label="联系人微信号" value={lead.wechatId || '未填写'} />
                  <InsightItem label="获客平台" value={lead.trafficPlatform || '未填写'} />
                  <InsightItem label="获客渠道" value={lead.acquisitionChannel || '未填写'} />
                  <InsightItem label="行业分类" value={lead.industry || '未填写'} />
                </div>
              </div>

              {isMarketingLeadDetailPage && (
                <>
                  <div className="detail-insight-card">
                    <div className="detail-section-title">
                      <span>线索分析</span>
                    </div>
                    <div className="detail-insight-grid">
                      {analysisSummaryItems.map((item) => (
                        <InsightItem key={item.label} label={item.label} value={item.value} />
                      ))}
                    </div>
                  </div>

                  <div className="detail-report-card">
                    <div className="detail-section-title">
                      <span>售前解决方案</span>
                    </div>
                    <div className="lead-presale-solution-list">
                      {presaleSolutionItems.map((item) => (
                        <div key={item.id} className="lead-presale-solution-item">
                          <strong>{item.name}</strong>
                          <p>{item.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="detail-report-card">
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
                      {analysisReportItems.map((item) => (
                        <InsightItem key={item.label} label={item.label} value={item.value} />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {isMarketingLeadDetailPage && activeTab === 'research' && (
          <div className="detail-tab-panel lead-detail-tab-panel">
            <section className="detail-side-column">
              <div className="detail-report-card">
                <div className="detail-section-head">
                  <div className="detail-section-title">
                    <Brain size={18} />
                    <span>{`${itemLabel}研究`}</span>
                  </div>
                  <button
                    type="button"
                    className={lead.researchStatus === 'researching' ? 'secondary-btn mini-btn' : 'primary-btn mini-btn'}
                    onClick={() => handleToggleResearch()}
                    disabled={lead.researchStatus === 'researching'}
                    aria-label={researchActionLabel}
                    title={researchActionLabel}
                  >
                    {researchActionLabel}
                  </button>
                </div>

                <div className="detail-nurture-meta">
                  <span className={`detail-nurture-badge is-${lead.researchStatus === 'completed' ? 'enabled' : lead.researchStatus === 'researching' ? 'running' : 'disabled'}`}>
                    {getResearchStatusText(lead.researchStatus)}
                  </span>
                  <span>最近研究时间：{lead.researchCompletedAt ? formatServerTimestamp(lead.researchCompletedAt, SERVER_NOW) : '暂无'}</span>
                </div>
                <div ref={reportSectionRef} className="detail-report-subsection">
                  <div className="detail-section-title">
                    <FileClock size={18} />
                    <span>公司信息反查报告</span>
                  </div>

                  {lead.researchStatus === 'completed' && lead.researchReport ? (
                    <div className="detail-report-content">
                      <div className="detail-report-meta">
                        最近生成时间：{formatServerTimestamp(lead.researchCompletedAt || lead.researchReport.generatedAt, SERVER_NOW)}
                      </div>
                      {companyAssessment && (
                        <div className="detail-report-assessment">
                          <span className={`detail-report-assessment-badge is-${companyAssessment.grade.toLowerCase()}`}>
                            总体评估 {companyAssessment.grade}级
                          </span>
                          <span>{companyAssessment.summary}</span>
                        </div>
                      )}
                      <ReportSection
                        title="工商信息"
                        items={[
                          { label: '公司名称', value: lead.researchReport.industrialCommercial.companyName },
                          { label: '统一社会信用代码', value: lead.researchReport.industrialCommercial.creditCode },
                          { label: '法定代表人', value: lead.researchReport.industrialCommercial.legalRepresentative },
                          { label: '注册资本', value: lead.researchReport.industrialCommercial.registeredCapital },
                          { label: '成立日期', value: lead.researchReport.industrialCommercial.establishedDate },
                          { label: '经营状态', value: lead.researchReport.industrialCommercial.operatingStatus },
                          { label: '经营范围', value: lead.researchReport.industrialCommercial.businessScope },
                          { label: '注册地址', value: lead.researchReport.industrialCommercial.registeredAddress },
                        ]}
                      />
                      <ReportSection
                        title="经营信息"
                        items={[
                          { label: '企业规模', value: lead.researchReport.operations.companySize },
                          { label: '参保人数', value: lead.researchReport.operations.insuredCount },
                          { label: '招投标信息', value: lead.researchReport.operations.tenderInfo },
                          { label: '专利信息', value: lead.researchReport.operations.patentInfo },
                          { label: '商标信息', value: lead.researchReport.operations.trademarkInfo },
                        ]}
                      />
                      <ReportSection
                        title="联系方式"
                        items={[
                          { label: '官方电话', value: lead.researchReport.contact.officialPhone },
                          { label: '邮箱', value: lead.researchReport.contact.email },
                          { label: '官网地址', value: lead.researchReport.contact.website },
                        ]}
                      />
                      <ReportSection
                        title="司法信息"
                        items={[
                          { label: '被执行人信息', value: lead.researchReport.legal.enforcementInfo },
                          { label: '失信信息', value: lead.researchReport.legal.dishonestyInfo },
                          { label: '行政处罚信息', value: lead.researchReport.legal.penaltyInfo },
                        ]}
                      />
                      <ReportSection
                        title="业务信息"
                        items={[
                          { label: '主营业务范围', value: lead.researchReport.business.mainBusiness },
                          { label: '合作供应商信息', value: lead.researchReport.business.supplierInfo },
                        ]}
                      />
                    </div>
                  ) : (
                    <div className="detail-report-empty">
                      <span className={`research-badge research-${lead.researchStatus}`}>{getResearchStatusText(lead.researchStatus)}</span>
                      <strong>{lead.researchStatus === 'researching' ? `${itemLabel}研究进行中` : '暂无反查报告'}</strong>
                      <p>
                        {lead.researchStatus === 'researching'
                          ? '系统正在异步生成公司信息反查报告，完成后会自动展示在这里。'
                          : `请先在上方“${itemLabel}研究”卡片中发起研究，系统会自动补充报告内容。`}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {isMarketingLeadDetailPage && activeTab === 'nurture' && (
          <div className="detail-tab-panel lead-detail-tab-panel">
            <section className="detail-side-column">
              <div className="detail-report-card">
                <div className="detail-section-head">
                  <div className="detail-section-title">
                    <Bot size={18} />
                    <span>{`${itemLabel}情感培养`}</span>
                  </div>
                  <button
                    type="button"
                    className={`detail-inline-switch ${lead.nurtureStatus === 'enabled' ? 'is-checked' : ''}`}
                    onClick={() => handleToggleNurture()}
                    aria-label={nurtureSwitchLabel}
                    title={nurtureSwitchLabel}
                    aria-pressed={lead.nurtureStatus === 'enabled'}
                  >
                    <span className="detail-inline-switch-label">{lead.nurtureStatus === 'enabled' ? '已开启' : '已关闭'}</span>
                    <span className="detail-inline-switch-track">
                      <span className="detail-inline-switch-thumb" />
                    </span>
                  </button>
                </div>

                <div className="detail-nurture-meta">
                  <span className={`detail-nurture-badge is-${lead.nurtureStatus}`}>
                    {lead.nurtureStatus === 'enabled' ? '开启' : '关闭'}
                  </span>
                  <span className="detail-nurture-meta-item">
                    <span className="detail-nurture-meta-label">开始时间</span>
                    <span className="detail-nurture-meta-value">{lead.nurtureStartedAt ? formatServerTimestamp(lead.nurtureStartedAt, SERVER_NOW) : '未开启'}</span>
                  </span>
                  <span className="detail-nurture-meta-item">
                    <span className="detail-nurture-meta-label">最近日报</span>
                    <span className="detail-nurture-meta-value">{lead.nurtureDailyReports[0] ? formatServerTimestamp(lead.nurtureDailyReports[0].generatedAt, SERVER_NOW) : '暂无'}</span>
                  </span>
                </div>

                {hasNurtureReports ? (
                  <div className="detail-nurture-list">
                    {lead.nurtureDailyReports.map((report) => (
                      <div key={report.id} className="detail-nurture-item">
                        <div className="detail-nurture-item-head">
                          <strong>{report.date} 日报</strong>
                          <span>{formatServerTimestamp(report.generatedAt, SERVER_NOW)}</span>
                        </div>
                        <p>{report.summary}</p>
                        <div className="detail-nurture-copy">{report.content}</div>
                        <div className="detail-nurture-action">建议动作：{report.actionSuggestion}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="detail-report-empty detail-action-card">
                    <strong>
                      {lead.nurtureStatus === 'enabled'
                        ? '暂无情感培养日报'
                        : lead.nurtureDailyReports.length > 0
                          ? '情感培养已关闭'
                          : '情感培养未开启'}
                    </strong>
                    <p>
                      {lead.nurtureStatus === 'enabled'
                        ? `当前可手动生成日报，系统会结合${itemLabel}状态输出培养建议。`
                        : lead.nurtureDailyReports.length > 0
                          ? '当前处于关闭状态，已生成的情感培养日报会直接展示在下方。'
                          : '开启后可在当前详情页手动生成情感培养日报。'}
                    </p>
                    {lead.nurtureStatus === 'enabled' && (
                      <div className="detail-card-actions">
                        {lead.nurtureDailyReports.length > 0 && (
                          <button type="button" className="secondary-btn" onClick={() => handleExportNurtureReports()}>
                            <Download size={16} />
                            导出日报
                          </button>
                        )}
                        <button type="button" className="primary-btn" onClick={() => handleGenerateNurtureReport()}>
                          生成日报
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {hasNurtureReports && (
                  <div className="detail-card-actions detail-card-actions-top">
                    <button type="button" className="secondary-btn" onClick={() => handleExportNurtureReports()}>
                      <Download size={16} />
                      导出日报
                    </button>
                    {lead.nurtureStatus === 'enabled' && (
                      <button type="button" className="primary-btn" onClick={() => handleGenerateNurtureReport()}>生成日报</button>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'follow' && (
          <>
            <div className="detail-tab-panel">
              <DetailFollowTimeline
                records={sortedRecords}
                fallbackUpdatedAt={lead.lastSyncedAt}
                viewMode={detailViewMode}
                onViewModeChange={setDetailViewMode}
                expandedRecordIds={expandedRecordIds}
                onToggleRecordExpand={toggleRecordExpand}
                action={(
                  <button type="button" className="primary-btn" onClick={() => openWriteProgress()}>
                    <Pencil size={16} />
                    写跟进
                  </button>
                )}
                resolveRawEntryRole={(record, entry) => {
                  if (record.source === 'manual') {
                    return 'manual'
                  }
                  return entry.speakerRole ?? getChatSpeakerRole(entry.speaker, lead, currentUser?.name ?? null)
                }}
              />

              {syncState === 'failed' && (
                <div className="detail-sync-error">
                  <span>{syncError || '同步失败，请稍后重试。'}</span>
                  <button type="button" onClick={() => void handleSync('retry')}>重试</button>
                </div>
              )}
            </div>

          </>
        )}

        {activeTab === 'change' && (
          <div className="detail-tab-panel lead-detail-tab-panel">
            <section className="detail-side-column">
              <DetailChangeRecords
                records={changeRecords.map((item) => ({
                  id: item.id,
                  source: item.operator.includes('系统') ? 'system' : 'manual',
                  title: item.operator,
                  time: formatServerTimestamp(item.time, SERVER_NOW),
                  content: item.content,
                }))}
              />
            </section>
          </div>
        )}
      </div>

      <Dialog
        open={editingLeadOpen}
        title={`编辑${itemLabel}资料`}
        onClose={() => {
          if (editingLeadDirty) {
            setConfirmDialog({ type: 'lead-edit-close' })
            return
          }
          setEditingLeadOpen(false)
        }}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => {
              if (editingLeadDirty) {
                setConfirmDialog({ type: 'lead-edit-close' })
                return
              }
              setEditingLeadOpen(false)
            }}
            >
              取消
            </button>
            <button type="button" className="primary-btn" disabled={!/^\d{11}$/.test(leadForm.phone)} onClick={() => saveLeadForm()}>
              保存
            </button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
            <label className="field-block compact">
              <span className="field-label">姓名</span>
              <input value={leadForm.name} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'name', event.target.value)} placeholder="请输入联系人姓名" />
            </label>
            <label className="field-block compact">
              <span className="field-label required">电话</span>
              <input value={leadForm.phone} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'phone', event.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="请输入联系电话" />
            </label>
            <label className="field-block compact">
              <span className="field-label">微信号</span>
              <input value={leadForm.wechatId} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'wechatId', event.target.value)} placeholder="请输入微信号" />
            </label>
            <label className="field-block compact">
              <span className="field-label">公司名称</span>
              <input value={leadForm.company} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'company', event.target.value)} placeholder="请输入公司名称" />
            </label>
            <label className="field-block compact">
              <span className="field-label">关闭当前线索</span>
              <select value={leadForm.isClosed ? 'yes' : 'no'} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'isClosed', event.target.value === 'yes')}>
                <option value="no">否</option>
                <option value="yes">是</option>
              </select>
            </label>
            <label className="field-block compact">
              <span className="field-label">获客渠道</span>
              <select value={leadForm.acquisitionChannel} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'acquisitionChannel', event.target.value)}>
                <option value="">请选择</option>
                {channelOptions.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label className="field-block compact">
              <span className="field-label">获客平台</span>
              <select value={leadForm.trafficPlatform} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'trafficPlatform', event.target.value)}>
                <option value="">请选择</option>
                {platformOptions.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label className="field-block compact">
              <span className="field-label">获客账号</span>
              <input value={leadForm.acquisitionAccount} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'acquisitionAccount', event.target.value)} placeholder="请输入获客账号" />
            </label>
            {leadForm.isClosed && (
              <label className="field-block compact full-span">
                <span className="field-label">关闭原因</span>
                <textarea value={leadForm.closeReason} onChange={(event) => updateLeadForm(setLeadForm, setEditingLeadDirty, 'closeReason', event.target.value)} rows={3} placeholder="请输入关闭跟进原因" />
              </label>
            )}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={writingProgressOpen}
        title={editingRecord ? '编辑跟进' : '写跟进'}
        onClose={() => {
          if (writingProgressDirty) {
            setConfirmDialog({ type: 'progress-close' })
            return
          }
          closeProgressDialog()
        }}
        panelClassName="lead-dialog-panel progress-dialog-panel"
        bodyClassName="lead-dialog-body progress-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => {
              if (writingProgressDirty) {
                setConfirmDialog({ type: 'progress-close' })
                return
              }
              closeProgressDialog()
            }}
            >取消</button>
            <button type="button" className="primary-btn" disabled={progressInvalid} onClick={() => saveProgress()}>
              确认保存
            </button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
            <label className="field-block compact">
              <span className="field-label required">跟进方式</span>
              <CustomSelect
                value={progressForm.method}
                placeholder="请选择"
                options={[{ value: '', label: '请选择' }, ...followMethodOptions]}
                onChange={(nextValue) => updateProgressForm(setProgressForm, setWritingProgressDirty, 'method', nextValue as FollowMethod | '')}
              />
            </label>
            <label className="field-block compact">
              <span className="field-label required">跟进时间</span>
              <CustomDateTimeInput
                value={progressForm.eventTime}
                placeholder="请选择时间"
                onChange={(nextValue) => updateProgressForm(setProgressForm, setWritingProgressDirty, 'eventTime', nextValue)}
              />
            </label>
            <div className="field-block compact full-span">
              <span className="field-label required">跟进人</span>
              <CustomMultiSelect
                value={progressForm.followers}
                placeholder="请选择跟进人"
                options={followPersonOptions}
                onChange={(nextValue) => updateProgressForm(setProgressForm, setWritingProgressDirty, 'followers', nextValue)}
              />
            </div>
            <label className="field-block compact full-span">
              <span className="field-label">备注内容</span>
              <textarea value={progressForm.remark} onChange={(event) => updateProgressForm(setProgressForm, setWritingProgressDirty, 'remark', event.target.value)} rows={4} placeholder="请输入跟进详细信息..." />
            </label>
            <div className="field-block compact full-span">
              <span className="field-label">上传附件</span>
              <div
                className="detail-upload-dropzone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => handleDropFiles(event)}
              >
                <input id="detail-upload-input" type="file" accept="image/*,video/*" multiple onChange={(event) => {
                  const files = Array.from(event.target.files ?? [])
                  appendAttachments(files)
                  event.currentTarget.value = ''
                }}
                />
                <label htmlFor="detail-upload-input" className="detail-upload-copy">
                  <Upload size={18} />
                  <span>点击或拖拽文件至此上传</span>
                </label>
              </div>
              {progressForm.attachments.length > 0 && (
                <div className="detail-upload-list">
                  {progressForm.attachments.map((attachment) => (
                    <span key={attachment.id} className="timeline-attachment-chip">
                      <Upload size={12} />
                      {attachment.name}
                      <button type="button" onClick={() => removeAttachment(attachment.id)}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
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

      <Dialog
        open={confirmDialog !== null}
        title={confirmDialog?.type === 'delete-record' ? '删除确认' : '退出确认'}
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
                if (confirmDialog?.type === 'lead-edit-close') {
                  setConfirmDialog(null)
                  setEditingLeadOpen(false)
                  setEditingLeadDirty(false)
                  return
                }
                if (confirmDialog?.type === 'progress-close') {
                  setConfirmDialog(null)
                  closeProgressDialog()
                  return
                }
                if (confirmDialog?.type === 'delete-record') {
                  patchLead(lead.id, { followRecords: lead.followRecords.filter((item) => item.id !== confirmDialog.record.id) })
                  setConfirmDialog(null)
                  pushToast('success', '跟进记录已删除。')
                }
              }}
            >
              {confirmDialog?.type === 'delete-record' ? '删除' : '退出'}
            </button>
          </>
        )}
      >
        <div className="confirm-dialog-content">
          <div className={`confirm-dialog-icon ${confirmDialog?.type === 'delete-record' ? 'is-danger' : 'is-warning'}`.trim()}>
            <AlertTriangle size={28} />
          </div>
          <div className="confirm-dialog-text">
            <div className="confirm-dialog-title">
              {confirmDialog?.type === 'delete-record' ? '确定删除此条跟进记录？' : '内容未保存，确定退出？'}
            </div>
            <div className="confirm-dialog-copy">
              {confirmDialog?.type === 'delete-record'
                ? '删除后当前跟进记录将无法找回，请谨慎操作。'
                : '退出后，当前填写的所有内容将被丢弃且无法恢复。'}
            </div>
          </div>
        </div>
      </Dialog>
    </>
  )

  function toggleRecordExpand(recordId: string) {
    setExpandedRecordIds((prev) => prev.includes(recordId) ? prev.filter((item) => item !== recordId) : [...prev, recordId])
  }

  function handleToggleResearch() {
    if (lead.researchStatus === 'researching') {
      pushToast('warning', '当前线索研究进行中。')
      return
    }

    const { startedCount } = startLeadResearch([lead.id])
    if (startedCount === 0) {
      pushToast('warning', '当前线索暂无法发起研究。')
      return
    }

    pushToast('success', lead.researchStatus === 'completed' ? '已重新发起线索研究，研究结果将自动更新。' : '已开启当前线索研究。')
  }

  function handleToggleNurture() {
    const nextEnabled = lead.nurtureStatus !== 'enabled'
    const { updatedCount } = toggleLeadNurturing([lead.id], nextEnabled)
    if (updatedCount === 0) {
      pushToast('warning', `当前${itemLabel}已处于${nextEnabled ? '开启' : '关闭'}状态。`)
      return
    }

    pushToast('success', `已${nextEnabled ? '开启' : '关闭'}当前${itemLabel}的情感培养。`)
  }

  function handleGenerateNurtureReport() {
    const result = generateLeadNurtureReport(lead.id)
    if (!result.generated) {
      pushToast('warning', '请先开启情感培养后再生成日报。')
      return
    }

    pushToast('success', '已生成最新情感培养日报。')
  }

  function handleExportNurtureReports() {
    if (lead.nurtureDailyReports.length === 0) {
      pushToast('warning', '当前暂无可导出的日报。')
      return
    }

    const content = lead.nurtureDailyReports.map((report) => [
      `${report.date} 日报`,
      `生成时间：${formatServerTimestamp(report.generatedAt, SERVER_NOW)}`,
      `摘要：${report.summary}`,
      `正文：${report.content}`,
      `建议动作：${report.actionSuggestion}`,
    ].join('\n')).join('\n\n----------------\n\n')

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${lead.company || lead.name || itemLabel}-情感培养日报.txt`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    pushToast('success', '日报已导出。')
  }

  function openWriteProgress(record?: FollowRecord) {
    if (record) {
      setEditingRecordId(record.id)
      setProgressForm({
        method: getMethodByRecord(record),
        eventTime: toDatetimeLocalValue(new Date(record.eventTime)),
        followers: getFollowersFromOperator(record.operator, currentUser?.name || lead.owner || ''),
        remark: record.content,
        attachments: record.attachments,
      })
    } else {
      setEditingRecordId(null)
      setProgressForm({
        method: '',
        eventTime: toDatetimeLocalValue(new Date(SERVER_NOW)),
        followers: getDefaultFollowers(currentUser?.name || lead.owner || ''),
        remark: '',
        attachments: [],
      })
    }
    setWritingProgressDirty(false)
    setWritingProgressOpen(true)
  }

  function closeProgressDialog() {
    setWritingProgressOpen(false)
    setWritingProgressDirty(false)
    setEditingRecordId(null)
    setProgressForm({
      method: '',
      eventTime: toDatetimeLocalValue(new Date(SERVER_NOW)),
      followers: getDefaultFollowers(currentUser?.name || lead.owner || ''),
      remark: '',
      attachments: [],
    })
  }

  function saveLeadForm() {
    patchLead(lead.id, {
      name: leadForm.name.trim(),
      phone: leadForm.phone.trim(),
      wechatId: leadForm.wechatId.trim(),
      company: leadForm.company.trim() || '未填写公司',
      isClosed: leadForm.isClosed,
      acquisitionChannel: leadForm.acquisitionChannel,
      trafficPlatform: leadForm.trafficPlatform,
      acquisitionAccount: leadForm.acquisitionAccount.trim(),
      closeReason: leadForm.isClosed ? (leadForm.closeReason.trim() || `当前${itemLabel}已关闭跟进。`) : '',
      closedAt: leadForm.isClosed ? (lead.closedAt || new Date(SERVER_NOW).toISOString()) : '',
    })
    setEditingLeadOpen(false)
    setEditingLeadDirty(false)
    pushToast('success', `${itemLabel}资料已更新。`)
  }

  function saveProgress() {
    if (progressInvalid) {
      return
    }

    const nextRecord = buildManualRecord(
      progressForm,
      progressForm.followers.join('、'),
      editingRecord ?? undefined,
    )

    const followRecords = editingRecord
      ? lead.followRecords.map((item) => item.id === editingRecord.id ? nextRecord : item)
      : [nextRecord, ...lead.followRecords]

    patchLead(lead.id, {
      followRecords,
      lastSyncedAt: lead.lastSyncedAt,
      aiSuggestion: buildSuggestionFromRecord(nextRecord, lead),
      rawChatProgress: progressForm.remark.trim() || lead.rawChatProgress,
    })
    pushToast('success', editingRecord ? '跟进记录已更新。' : '已写入最新进展。')
    closeProgressDialog()
  }

  function appendAttachments(files: File[]) {
    if (files.length === 0) {
      return
    }
    const nextAttachments = files.map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      name: file.name,
      kind: file.type.startsWith('image') ? 'image' : file.type.startsWith('video') ? 'video' : 'file',
    } satisfies FollowRecordAttachment))
    setProgressForm((prev) => ({ ...prev, attachments: [...prev.attachments, ...nextAttachments] }))
    setWritingProgressDirty(true)
  }

  function handleDropFiles(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    appendAttachments(Array.from(event.dataTransfer.files))
  }

  function removeAttachment(id: string) {
    setProgressForm((prev) => ({ ...prev, attachments: prev.attachments.filter((item) => item.id !== id) }))
    setWritingProgressDirty(true)
  }

  async function handleSync(mode: 'auto' | 'manual' | 'retry') {
    if (syncState === 'loading') {
      return
    }
    setSyncState('loading')
    setSyncError('')

    await new Promise((resolve) => window.setTimeout(resolve, mode === 'auto' ? 900 : 1200))

    const shouldFail = mode !== 'auto' && lead.followRecords.length % 5 === 0
    if (shouldFail) {
      setSyncState('failed')
      setSyncError('同步失败，请稍后重试。')
      return
    }

    const syncedAt = new Date(SERVER_NOW).toISOString()
    const record = buildSystemSyncRecord(lead, syncedAt)
    patchLead(lead.id, {
      lastSyncedAt: syncedAt,
      followRecords: [record, ...lead.followRecords],
      aiSuggestion: buildSuggestionFromRecord(record, lead),
    })
    setSyncState('idle')
    pushToast('success', '已更新最新进展~')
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

type SelectOptionItem = { value: string, label: string, disabled?: boolean }

function CustomSelect({
  value,
  placeholder,
  options,
  onChange,
  disabled = false,
}: {
  value: string
  placeholder: string
  options: SelectOptionItem[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const selected = options.find((item) => item.value === value) ?? null
  const displayedText = selected?.label ?? placeholder
  const showPlaceholder = !selected || selected.value === ''

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const handlePointerDown = (event: PointerEvent) => {
      const root = rootRef.current
      if (!root) {
        return
      }
      if (event.target instanceof Node && !root.contains(event.target)) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  return (
    <div ref={rootRef} className={`ds-select ${disabled ? 'is-disabled' : ''}`.trim()}>
      <button
        type="button"
        className="ds-select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation()
            setOpen(false)
          }
        }}
      >
        <span className={`ds-select-value ${showPlaceholder ? 'is-placeholder' : ''}`.trim()}>{displayedText}</span>
        <ChevronDown size={16} className={`ds-select-caret ${open ? 'is-open' : ''}`.trim()} />
      </button>
      {open && (
        <div className="ds-select-panel" role="listbox" aria-label={placeholder}>
          {options.map((option, index) => {
            const selectedOption = option.value === value
            return (
              <button
                key={`${option.value}-${index}`}
                type="button"
                role="option"
                aria-selected={selectedOption}
                className={`ds-select-option ${selectedOption ? 'is-selected' : ''}`.trim()}
                disabled={disabled || option.disabled}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CustomMultiSelect({
  value,
  placeholder,
  options,
  onChange,
  disabled = false,
}: {
  value: string[]
  placeholder: string
  options: string[]
  onChange: (value: string[]) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)
  const [panelStyle, setPanelStyle] = useState<{ top: number, left: number }>({ top: 0, left: 0 })

  const displayedText = useMemo(() => {
    if (value.length === 0) {
      return placeholder
    }
    if (value.length <= 2) {
      return value.join('、')
    }
    return `${value.slice(0, 2).join('、')} 等${value.length}人`
  }, [placeholder, value])

  const showPlaceholder = value.length === 0

  const filteredOptions = useMemo(() => {
    const normalized = query.trim()
    if (!normalized) {
      return options
    }
    return options.filter((item) => item.includes(normalized))
  }, [options, query])

  useEffect(() => {
    const root = rootRef.current
    if (!root) {
      setPortalHost(null)
      return
    }
    setPortalHost(root.closest('.dialog-overlay') as HTMLElement | null)
  }, [])

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const handlePointerDown = (event: PointerEvent) => {
      const root = rootRef.current
      const panel = panelRef.current
      if (!root) {
        return
      }
      if (event.target instanceof Node && !root.contains(event.target) && (!panel || !panel.contains(event.target))) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const updatePanelPosition = () => {
      const trigger = triggerRef.current
      const panel = panelRef.current
      if (!trigger || !panel) {
        return
      }

      const triggerRect = trigger.getBoundingClientRect()
      const panelRect = panel.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const gap = 8
      const horizontalPadding = 16
      const verticalPadding = 16

      let left = triggerRect.left
      if (left + panelRect.width > viewportWidth - horizontalPadding) {
        left = viewportWidth - horizontalPadding - panelRect.width
      }
      left = Math.max(horizontalPadding, left)

      let top = triggerRect.bottom + gap
      if (top + panelRect.height > viewportHeight - verticalPadding) {
        const aboveTop = triggerRect.top - gap - panelRect.height
        top = aboveTop >= verticalPadding ? aboveTop : Math.max(verticalPadding, viewportHeight - verticalPadding - panelRect.height)
      }

      setPanelStyle({ top, left })
    }

    const rafId = window.requestAnimationFrame(updatePanelPosition)
    window.addEventListener('resize', updatePanelPosition)
    window.addEventListener('scroll', updatePanelPosition, true)
    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', updatePanelPosition)
      window.removeEventListener('scroll', updatePanelPosition, true)
    }
  }, [open, query, value.length])

  return (
    <div ref={rootRef} className={`ds-mselect ${disabled ? 'is-disabled' : ''}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        className="ds-select-trigger ds-mselect-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => {
            const next = !prev
            if (!next) {
              setQuery('')
            }
            return next
          })
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation()
            setOpen(false)
            setQuery('')
          }
        }}
      >
        <span className={`ds-select-value ${showPlaceholder ? 'is-placeholder' : ''}`.trim()}>{displayedText}</span>
        <ChevronDown size={16} className={`ds-select-caret ${open ? 'is-open' : ''}`.trim()} />
      </button>
      {open && portalHost && createPortal((
        <div ref={panelRef} className="ds-select-panel ds-mselect-panel" role="listbox" aria-label={placeholder} style={{ top: `${panelStyle.top}px`, left: `${panelStyle.left}px` }}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="ds-mselect-search"
            placeholder="搜索跟进人"
          />
          <div className="ds-mselect-list">
            {filteredOptions.map((person) => {
              const selected = value.includes(person)
              const initials = person.slice(0, 1)
              return (
                <button
                  key={person}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`ds-mselect-option ${selected ? 'is-selected' : ''}`.trim()}
                  onClick={() => {
                    const next = selected ? value.filter((item) => item !== person) : [...value, person]
                    onChange(next)
                  }}
                >
                  <span className="ds-mselect-avatar" aria-hidden="true">{initials}</span>
                  <span className="ds-mselect-name">{person}</span>
                  <span className="ds-mselect-check" aria-hidden="true" />
                </button>
              )
            })}
          </div>
          <div className="ds-mselect-actions">
            <button type="button" className="secondary-btn mini-btn" onClick={() => {
              onChange([])
              setOpen(false)
              setQuery('')
            }}>清空</button>
            <button type="button" className="primary-btn mini-btn" onClick={() => {
              setOpen(false)
              setQuery('')
            }}>完成</button>
          </div>
        </div>
      ), portalHost)}
    </div>
  )
}

function CustomDateTimeInput({
  value,
  placeholder,
  onChange,
  disabled = false,
}: {
  value: string
  placeholder: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [draftDate, setDraftDate] = useState('')
  const [draftTime, setDraftTime] = useState('')
  const [viewMonth, setViewMonth] = useState(() => getMonthStart(new Date(SERVER_NOW)))
  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)
  const [panelStyle, setPanelStyle] = useState<{ top: number, left: number }>({ top: 0, left: 0 })

  const displayedText = value ? formatDisplayDateTime(value) : placeholder
  const showPlaceholder = !value
  const selectedDate = draftDate ? parseDateOnly(draftDate) : null
  const calendarDays = useMemo(() => buildCalendarDays(viewMonth), [viewMonth])
  const hourOptions = useMemo(() => Array.from({ length: 24 }, (_, index) => `${index}`.padStart(2, '0')), [])
  const minuteOptions = useMemo(() => Array.from({ length: 12 }, (_, index) => `${index * 5}`.padStart(2, '0')), [])
  const selectedHour = draftTime.slice(0, 2)
  const selectedMinute = draftTime.slice(3, 5)

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const handlePointerDown = (event: PointerEvent) => {
      const root = rootRef.current
      if (!root) {
        return
      }
      const panel = panelRef.current
      if (event.target instanceof Node && !root.contains(event.target) && (!panel || !panel.contains(event.target))) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  useEffect(() => {
    const root = rootRef.current
    if (!root) {
      setPortalHost(null)
      return
    }
    setPortalHost(root.closest('.dialog-overlay') as HTMLElement | null)
  }, [])

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const updatePanelPosition = () => {
      const trigger = triggerRef.current
      const panel = panelRef.current
      if (!trigger || !panel) {
        return
      }

      const triggerRect = trigger.getBoundingClientRect()
      const panelRect = panel.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const gap = 8
      const horizontalPadding = 16
      const verticalPadding = 16

      let left = triggerRect.left
      if (left + panelRect.width > viewportWidth - horizontalPadding) {
        left = viewportWidth - horizontalPadding - panelRect.width
      }
      left = Math.max(horizontalPadding, left)

      let top = triggerRect.bottom + gap
      if (top + panelRect.height > viewportHeight - verticalPadding) {
        const aboveTop = triggerRect.top - gap - panelRect.height
        top = aboveTop >= verticalPadding ? aboveTop : Math.max(verticalPadding, viewportHeight - verticalPadding - panelRect.height)
      }

      setPanelStyle({ top, left })
    }

    const rafId = window.requestAnimationFrame(updatePanelPosition)
    window.addEventListener('resize', updatePanelPosition)
    window.addEventListener('scroll', updatePanelPosition, true)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', updatePanelPosition)
      window.removeEventListener('scroll', updatePanelPosition, true)
    }
  }, [open, draftDate, draftTime, viewMonth])

  const syncDraftFromValue = () => {
    if (!value) {
      setDraftDate('')
      setDraftTime('')
      setViewMonth(getMonthStart(new Date(SERVER_NOW)))
      return
    }
    const [datePart, timePart = ''] = value.split('T')
    setDraftDate(datePart)
    setDraftTime(timePart.slice(0, 5))
    setViewMonth(getMonthStart(parseDateOnly(datePart)))
  }

  const commitIfComplete = (nextDate: string, nextTime: string) => {
    if (!nextDate || !nextTime) {
      return
    }
    onChange(`${nextDate}T${nextTime}`)
  }

  return (
    <div ref={rootRef} className={`ds-datetime ${disabled ? 'is-disabled' : ''}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        className="ds-select-trigger ds-datetime-trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => {
            const next = !prev
            if (next) {
              syncDraftFromValue()
            }
            return next
          })
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation()
            setOpen(false)
          }
        }}
      >
        <span className="ds-datetime-left">
          <span className={`ds-select-value ds-datetime-value ${showPlaceholder ? 'is-placeholder' : ''}`.trim()}>{displayedText}</span>
        </span>
        <span className="ds-datetime-trigger-icon">
          <Calendar size={16} className="ds-datetime-icon" />
        </span>
      </button>
      {open && portalHost && createPortal((
        <div ref={panelRef} className="ds-select-panel ds-datetime-panel" role="dialog" aria-label={placeholder} style={{ top: `${panelStyle.top}px`, left: `${panelStyle.left}px` }}>
          <div className="ds-datetime-shell">
            <div className="ds-calendar-panel">
              <div className="ds-calendar-head">
                <button type="button" className="icon-btn ghost-btn ds-calendar-nav" onClick={() => setViewMonth((prev) => addMonths(prev, -1))} aria-label="上个月">
                  <ChevronLeft size={16} />
                </button>
                <strong>{formatMonthTitle(viewMonth)}</strong>
                <button type="button" className="icon-btn ghost-btn ds-calendar-nav" onClick={() => setViewMonth((prev) => addMonths(prev, 1))} aria-label="下个月">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="ds-calendar-weekdays">
                {['日', '一', '二', '三', '四', '五', '六'].map((weekday) => <span key={weekday}>{weekday}</span>)}
              </div>
              <div className="ds-calendar-grid">
                {calendarDays.map((day) => {
                  const isSelected = selectedDate ? isSameDate(day.date, selectedDate) : false
                  const isToday = isSameDate(day.date, new Date(SERVER_NOW))
                  return (
                    <button
                      key={day.key}
                      type="button"
                      className={`ds-calendar-day ${day.inCurrentMonth ? '' : 'is-outside'} ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`.trim()}
                      onClick={() => {
                        const nextDate = formatDateOnly(day.date)
                        setDraftDate(nextDate)
                        setViewMonth(getMonthStart(day.date))
                        commitIfComplete(nextDate, draftTime)
                      }}
                    >
                      {day.date.getDate()}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="ds-time-panel">
              <div className="ds-time-column">
                <div className="ds-time-title">小时</div>
                <div className="ds-time-list">
                  {hourOptions.map((hour) => (
                    <button
                      key={hour}
                      type="button"
                      className={`ds-time-chip ${selectedHour === hour ? 'is-selected' : ''}`.trim()}
                      onClick={() => {
                        const nextTime = `${hour}:${selectedMinute || '00'}`
                        setDraftTime(nextTime)
                        commitIfComplete(draftDate, nextTime)
                      }}
                    >
                      {hour}
                    </button>
                  ))}
                </div>
              </div>
              <div className="ds-time-column">
                <div className="ds-time-title">分钟</div>
                <div className="ds-time-list">
                  {minuteOptions.map((minute) => (
                    <button
                      key={minute}
                      type="button"
                      className={`ds-time-chip ${selectedMinute === minute ? 'is-selected' : ''}`.trim()}
                      onClick={() => {
                        const nextTime = `${selectedHour || '00'}:${minute}`
                        setDraftTime(nextTime)
                        commitIfComplete(draftDate, nextTime)
                      }}
                    >
                      {minute}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="ds-datetime-actions">
            <button
              type="button"
              className="secondary-btn mini-btn"
              onClick={() => {
                const now = toDatetimeLocalValue(new Date(SERVER_NOW))
                onChange(now)
                setOpen(false)
              }}
            >
              现在
            </button>
            <div className="ds-datetime-actions-right">
              <button type="button" className="secondary-btn mini-btn" onClick={() => setOpen(false)}>关闭</button>
              <button
                type="button"
                className="primary-btn mini-btn"
                onClick={() => {
                  if (draftDate && draftTime) {
                    onChange(`${draftDate}T${draftTime}`)
                  }
                  setOpen(false)
                }}
              >
                确定
              </button>
              <button
                type="button"
                className="secondary-btn mini-btn"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
              >
                清空
              </button>
            </div>
          </div>
        </div>
      ), portalHost)}
    </div>
  )
}

function ReportSection({
  title,
  items,
}: {
  title: string
  items: Array<{ label: string, value: string }>
}) {
  return (
    <section className="detail-report-section">
      <div className="detail-report-section-title">{title}</div>
      <div className="detail-report-grid">
        {items.map((item) => (
          <div key={`${title}-${item.label}`} className="detail-report-item">
            <span>{item.label}</span>
            <strong>{item.value || '未披露'}</strong>
          </div>
        ))}
      </div>
    </section>
  )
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

function updateLeadForm<K extends keyof LeadEditFormState>(
  setFormState: React.Dispatch<React.SetStateAction<LeadEditFormState>>,
  setDirty: React.Dispatch<React.SetStateAction<boolean>>,
  field: K,
  value: LeadEditFormState[K],
) {
  setFormState((prev) => ({ ...prev, [field]: value }))
  setDirty(true)
}

function updateProgressForm<K extends keyof ProgressFormState>(
  setFormState: React.Dispatch<React.SetStateAction<ProgressFormState>>,
  setDirty: React.Dispatch<React.SetStateAction<boolean>>,
  field: K,
  value: ProgressFormState[K],
) {
  setFormState((prev) => ({ ...prev, [field]: value }))
  setDirty(true)
}

function getResearchStatusText(status: LeadResearchStatus) {
  return {
    idle: '待研究',
    researching: '研究中',
    completed: '已完成',
    failed: '失败',
  }[status]
}

function getMethodByRecord(record: FollowRecord): FollowMethod {
  if (record.title.includes('电话')) return 'phone'
  if (record.title.includes('微信')) return 'wechat'
  if (record.title.includes('拜访')) return 'visit'
  return 'proposal'
}

function getDefaultFollowers(defaultName: string) {
  return defaultName ? [defaultName] : []
}

function getFollowersFromOperator(operator: string, fallbackName: string) {
  const normalized = operator
    .split(/[、,，/]/)
    .map((item) => item.trim())
    .filter(Boolean)
  return normalized.length > 0 ? normalized : getDefaultFollowers(fallbackName)
}

function parseDateOnly(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

function formatDateOnly(date: Date) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDisplayDateTime(value: string) {
  const [datePart, timePart = ''] = value.split('T')
  const [year, month, day] = datePart.split('-')
  const time = timePart.slice(0, 5)
  return [year, month, day].filter(Boolean).join('/') + (time ? ` ${time}` : '')
}

function getMonthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function addMonths(date: Date, offset: number) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1)
}

function formatMonthTitle(date: Date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月`
}

function isSameDate(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
}

function buildCalendarDays(viewMonth: Date) {
  const monthStart = getMonthStart(viewMonth)
  const gridStart = new Date(monthStart)
  gridStart.setDate(monthStart.getDate() - monthStart.getDay())

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return {
      key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      date,
      inCurrentMonth: date.getMonth() === viewMonth.getMonth(),
    }
  })
}

function getChatSpeakerRole(speaker: string, lead: LeadItem, currentUserName: string | null) {
  const normalizedSpeaker = speaker.trim()
  const internalNames = new Set<string>([
    lead.owner,
    currentUserName ?? '',
  ].filter(Boolean) as string[])

  if (internalNames.has(normalizedSpeaker)) {
    return 'internal' as const
  }

  const company = (lead.company || '').trim()
  if (company && normalizedSpeaker.includes(company)) {
    return 'customer' as const
  }

  return 'customer' as const
}

function buildManualRecord(form: ProgressFormState, operator: string, previous?: FollowRecord): FollowRecord {
  const eventTime = new Date(form.eventTime).toISOString()
  const recordId = previous?.id ?? `manual-${Date.now()}`
  return {
    id: recordId,
    source: 'manual',
    type: 'note',
    title: getMethodText(form.method || 'phone'),
    eventTime,
    operator,
    summary: form.remark.trim() || '已添加一条人工跟进记录。',
    content: form.remark.trim() || '已记录本次跟进行为。',
    rawEntries: [
      {
        id: `${recordId}-raw`,
        time: eventTime,
        speaker: operator,
        content: form.remark.trim() || '已记录本次跟进行为。',
      },
    ],
    attachments: form.attachments,
    history: [
      ...(previous?.history ?? []),
      {
        id: `${recordId}-history-${Date.now()}`,
        changedAt: new Date(SERVER_NOW).toISOString(),
        operator,
        description: previous ? '编辑人工跟进记录。' : '新增人工跟进记录。',
      },
    ],
  }
}

function buildSystemSyncRecord(lead: LeadItem, syncedAt: string): FollowRecord {
  return {
    id: `system-sync-${Date.now()}`,
    source: 'system',
    type: 'text_sync',
    title: '企微聊天记录同步',
    eventTime: syncedAt,
    operator: '系统',
    summary: `系统同步到 ${lead.company || lead.name} 的最新聊天进展，建议继续围绕预算和决策链路推进。`,
    content: '系统已自动完成企微聊天记录同步，并生成最新 AI 摘要。',
    rawEntries: [
      {
        id: `sync-raw-${Date.now()}`,
        time: syncedAt,
        speaker: lead.owner || '祥承',
        speakerRole: 'internal',
        content: '已同步最近一轮企微会话记录。',
      },
    ],
    attachments: [],
    history: [
      {
        id: `sync-history-${Date.now()}`,
        changedAt: syncedAt,
        operator: '系统',
        description: '手动触发同步，更新最新进展记录。',
      },
    ],
  }
}

function buildSuggestionFromRecord(record: FollowRecord, lead: LeadItem) {
  if (record.source === 'manual' && record.content.includes('预算')) {
    return '客户当前对预算较敏感，建议下次沟通时重点介绍性价比和优惠政策。'
  }
  return `建议结合 ${lead.company || '当前客户'} 的业务场景，优先确认采购节点，并补充一版更贴近需求的方案说明。`
}

function getMethodText(method: FollowMethod) {
  return {
    phone: '电话再访后纪要',
    wechat: '微信跟进记录',
    visit: '现场拜访记录',
    proposal: '方案发送记录',
  }[method]
}

function toDatetimeLocalValue(date: Date) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  const hour = `${date.getHours()}`.padStart(2, '0')
  const minute = `${date.getMinutes()}`.padStart(2, '0')
  return `${year}-${month}-${day}T${hour}:${minute}`
}
