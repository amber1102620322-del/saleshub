import { useEffect, useMemo } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'
import { getOpportunityStageText } from '@/utils/opportunity'

export default function OpportunityApplicationsPage() {
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const opportunityApplications = useAppStore((state) => state.opportunityApplications)
  const opportunities = useAppStore((state) => state.opportunities)
  const approveOpportunityClaimApplication = useAppStore((state) => state.approveOpportunityClaimApplication)
  const rejectOpportunityClaimApplication = useAppStore((state) => state.rejectOpportunityClaimApplication)
  const pushToast = useAppStore((state) => state.pushToast)

  useEffect(() => {
    document.title = '商机申请 - AI营销管理平台'
  }, [])

  const opportunityIdSet = useMemo(() => new Set(opportunities.map((item) => item.id)), [opportunities])
  const pendingApplications = useMemo(
    () => opportunityApplications
      .filter((item) => item.status === 'pending' && item.opportunityIds.every((id) => opportunityIdSet.has(id)))
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    [opportunityApplications, opportunityIdSet],
  )
  const historyApplications = useMemo(
    () => opportunityApplications
      .filter((item) => item.status !== 'pending' && item.opportunityIds.every((id) => opportunityIdSet.has(id)))
      .sort((left, right) => new Date(right.reviewedAt || right.createdAt).getTime() - new Date(left.reviewedAt || left.createdAt).getTime()),
    [opportunityApplications, opportunityIdSet],
  )

  if (!isDirectorTestView) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>商机申请</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>当前仅销售总监测试视角可查看商机流转申请。</strong>
        </div>
      </section>
    )
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>商机申请说明</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>商机新建和领取现已改为二次确认后直接生效，不再需要销售总监审批。</strong>
          <p>当前页面仅审批商机转派和关闭申请。</p>
        </div>
      </section>

      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>待审批商机申请</h2>
            <span className="count-tag">共 {pendingApplications.length} 条</span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>申请类型</th>
                <th>申请人</th>
                <th>商机信息</th>
                <th>申请说明</th>
                <th>申请时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {pendingApplications.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="table-empty">
                      <strong>当前没有待审批的商机申请</strong>
                    </div>
                  </td>
                </tr>
              )}

              {pendingApplications.map((application) => (
                <tr key={application.id}>
                  <td>{application.kind === 'close' ? '关闭申请' : '转派申请'}</td>
                  <td className="cell-strong">{application.applicantName}</td>
                  <td>
                    <div className="application-leads">
                      {application.opportunityIds.map((opportunityId) => {
                        const opportunity = opportunities.find((item) => item.id === opportunityId)
                        return (
                          <div key={`${application.id}-${opportunityId}`} className="application-lead-chip">
                            {opportunity?.opportunityName || opportunityId} / {opportunity ? getOpportunityStageText(opportunity.stage) : '未知阶段'}
                          </div>
                        )
                      })}
                    </div>
                    {application.kind === 'transfer' && <div className="cell-sub-copy">目标销售：{application.assignedTo || '未指定'}</div>}
                  </td>
                  <td>{application.applicationReason || '未填写'}</td>
                  <td>{formatServerTimestamp(application.createdAt, SERVER_NOW)}</td>
                  <td className="actions-col">
                    <button
                      type="button"
                      className="table-link"
                      onClick={() => {
                        approveOpportunityClaimApplication(application.id, currentUser?.name || '销售总监')
                        pushToast('success', `已审批通过 ${application.applicantName} 的商机${application.kind === 'close' ? '关闭' : '流转'}申请。`)
                      }}
                    >
                      审批通过
                    </button>
                    <button
                      type="button"
                      className="table-link danger"
                      onClick={() => {
                        rejectOpportunityClaimApplication(application.id, currentUser?.name || '销售总监')
                        pushToast('warning', `已驳回 ${application.applicantName} 的商机${application.kind === 'close' ? '关闭' : '流转'}申请。`)
                      }}
                    >
                      驳回
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>审批历史</h2>
            <span className="count-tag">共 {historyApplications.length} 条</span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>审批结果</th>
                <th>申请类型</th>
                <th>申请人</th>
                <th>商机信息</th>
                <th>审批人</th>
                <th>审批时间</th>
              </tr>
            </thead>
            <tbody>
              {historyApplications.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="table-empty">
                      <strong>暂无审批历史</strong>
                    </div>
                  </td>
                </tr>
              )}

              {historyApplications.map((application) => (
                <tr key={application.id}>
                  <td>
                    <span className={`application-status application-${application.status}`}>
                      {application.status === 'approved' ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      {application.status === 'approved' ? '已通过' : '已驳回'}
                    </span>
                  </td>
                  <td>{application.kind === 'close' ? '关闭申请' : '转派申请'}</td>
                  <td>{application.applicantName}</td>
                  <td>
                    <div className="application-leads">
                      {application.opportunityIds.map((opportunityId) => {
                        const opportunity = opportunities.find((item) => item.id === opportunityId)
                        return (
                          <div key={`${application.id}-${opportunityId}`} className="application-lead-chip">
                            {opportunity?.opportunityName || opportunityId} / {opportunity ? getOpportunityStageText(opportunity.stage) : '未知阶段'}
                          </div>
                        )
                      })}
                    </div>
                    {application.kind === 'transfer' && <div className="cell-sub-copy">目标销售：{application.assignedTo || '未指定'}</div>}
                  </td>
                  <td>{application.reviewerName || '未记录'}</td>
                  <td>{application.reviewedAt ? formatServerTimestamp(application.reviewedAt, SERVER_NOW) : '未审批'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
