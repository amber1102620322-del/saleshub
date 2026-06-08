import { useEffect, useMemo, useState } from 'react'
import { ClipboardList, FileCheck2, PackageSearch } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { ORDER_INVENTORY_FCST_ROUTE } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import { getFcstStatusText, readStoredFcstPlans } from '@/utils/orderInventory'

type FcstDetailTab = 'basic' | 'summary' | 'audit'

export default function FcstDetailPage() {
  const navigate = useNavigate()
  const { planId } = useParams()
  const projects = useAppStore((state) => state.projects)
  const opportunities = useAppStore((state) => state.opportunities)
  const [activeTab, setActiveTab] = useState<FcstDetailTab>('basic')

  useEffect(() => {
    document.title = '销售计划详情 - AI营销管理平台'
  }, [])

  const plan = useMemo(
    () => readStoredFcstPlans(projects, opportunities).find((item) => item.id === planId),
    [opportunities, planId, projects],
  )

  if (!plan) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>销售计划详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>未找到对应销售计划</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(ORDER_INVENTORY_FCST_ROUTE)}>返回FCST管理</button>
        </div>
      </section>
    )
  }

  return (
    <div className="opportunity-detail-page project-detail-page">
      <section className="detail-summary-card">
        <div className="detail-summary-main">
          <div className="detail-summary-copy">
            <div className="detail-summary-title-row">
              <h1>{plan.projectName}</h1>
              <span className="status-badge status-following">{getFcstStatusText(plan.status)}</span>
            </div>
            <div className="detail-summary-meta">
              <span>直接客户：{plan.directCustomer}</span>
              <span className="detail-divider-dot" />
              <span>整机料号：{plan.materialCode}</span>
              <span className="detail-divider-dot" />
              <span>事业部：{plan.businessUnit}</span>
              <span className="detail-divider-dot" />
              <span>创建时间：{plan.createdAt}</span>
            </div>
          </div>
        </div>
        <div className="detail-summary-actions">
          <button type="button" className="secondary-btn" onClick={() => navigate(ORDER_INVENTORY_FCST_ROUTE)}>返回列表</button>
        </div>
      </section>

      <div className="detail-tabs">
        <button type="button" className={`detail-tab ${activeTab === 'basic' ? 'is-active' : ''}`} onClick={() => setActiveTab('basic')}>基本信息</button>
        <button type="button" className={`detail-tab ${activeTab === 'summary' ? 'is-active' : ''}`} onClick={() => setActiveTab('summary')}>自动填充信息</button>
        <button type="button" className={`detail-tab ${activeTab === 'audit' ? 'is-active' : ''}`} onClick={() => setActiveTab('audit')}>审核状态</button>
      </div>

      <div className="detail-tab-panel">
        {activeTab === 'basic' && (
          <section className="detail-insight-card">
            <div className="detail-section-title">
              <ClipboardList size={18} />
              <span>销售计划信息</span>
            </div>
            <div className="detail-insight-grid">
              <InsightItem label="事业部" value={plan.businessUnit} />
              <InsightItem label="直接客户" value={plan.directCustomer} />
              <InsightItem label="祥承项目" value={plan.projectName} />
              <InsightItem label="整机料号" value={plan.materialCode} />
              <InsightItem label="出货方式" value={plan.shippingMode} />
              <InsightItem label="单价(RMB/未税)" value={plan.unitPrice.toLocaleString('zh-CN')} />
              <InsightItem label="销售计划数量" value={`${plan.planQuantity}`} />
              <InsightItem label="全局决策数量" value={`${plan.decisionQuantity}`} />
            </div>
          </section>
        )}

        {activeTab === 'summary' && (
          <section className="detail-insight-card">
            <div className="detail-section-title">
              <PackageSearch size={18} />
              <span>系统自动填充信息</span>
            </div>
            <div className="detail-insight-grid">
              <InsightItem label="客户国家" value={plan.country} />
              <InsightItem label="客户区域" value={plan.region} />
              <InsightItem label="新/老客户" value={plan.customerType} />
              <InsightItem label="是否海外" value={plan.isOversea} />
              <InsightItem label="产品线" value={plan.productLine} />
              <InsightItem label="平台" value={plan.platform} />
              <InsightItem label="CPU" value={plan.cpu} />
              <InsightItem label="内存" value={plan.memory} />
              <InsightItem label="下单时间" value={plan.orderDate} />
            </div>
          </section>
        )}

        {activeTab === 'audit' && (
          <section className="detail-insight-card">
            <div className="detail-section-title">
              <FileCheck2 size={18} />
              <span>审核状态</span>
            </div>
            <div className="dialog-intro-card fcst-audit-card">
              <strong>{plan.status === 'pending_review' ? '等待新业务线上营销中心审核' : '已同步至 HUB 系统'}</strong>
              <p>
                {plan.status === 'pending_review'
                  ? '销售计划已提交，当前进入审核队列，审核通过后可参与全局汇总决策并同步至 HUB 系统。'
                  : '该销售计划已完成审核并同步至 HUB 系统，可在 FCST 汇总报表中继续查看决策数量。'}
              </p>
            </div>
          </section>
        )}
      </div>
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
