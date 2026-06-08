import { useEffect, useMemo } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { formatServerTimestamp, SERVER_NOW } from '@/utils/date'

function getApplicationKindText(kind: 'claim' | 'abandon') {
  return kind === 'abandon' ? '放弃申请' : '领取申请'
}

export default function LeadApplicationsPage() {
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const leadApplications = useAppStore((state) => state.leadApplications)
  const leads = useAppStore((state) => state.leads)
  const approveLeadClaimApplication = useAppStore((state) => state.approveLeadClaimApplication)
  const rejectLeadClaimApplication = useAppStore((state) => state.rejectLeadClaimApplication)
  const pushToast = useAppStore((state) => state.pushToast)

  useEffect(() => {
    document.title = '线索申请 - AI营销管理平台'
  }, [])

  const pendingApplications = useMemo(
    () => leadApplications.filter((item) => item.kind === 'abandon' && item.status === 'pending').sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    [leadApplications],
  )
  const historyApplications = useMemo(
    () => leadApplications.filter((item) => item.kind === 'abandon' && item.status !== 'pending').sort((left, right) => new Date(right.reviewedAt || right.createdAt).getTime() - new Date(left.reviewedAt || left.createdAt).getTime()),
    [leadApplications],
  )

  if (!isDirectorTestView) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>线索申请</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>当前仅销售总监测试视角可查看线索申请。</strong>
        </div>
      </section>
    )
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>待审批线索放弃申请</h2>
            <span className="count-tag">共 {pendingApplications.length} 条</span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>申请类型</th>
                <th>申请人</th>
                <th>线索信息</th>
                <th>申请时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {pendingApplications.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="table-empty">
                      <strong>当前没有待审批的线索放弃申请</strong>
                    </div>
                  </td>
                </tr>
              )}

              {pendingApplications.map((application) => (
                <tr key={application.id}>
                  <td>
                    <span className="application-kind-tag">{getApplicationKindText(application.kind)}</span>
                  </td>
                  <td className="cell-strong">{application.applicantName}</td>
                  <td>
                    <div className="application-leads">
                      {application.leadIds.map((leadId) => {
                        const lead = leads.find((item) => item.id === leadId)
                        return (
                          <div key={`${application.id}-${leadId}`} className="application-lead-chip">
                            #{leadId} {lead?.company || lead?.name || '线索'}
                          </div>
                        )
                      })}
                    </div>
                  </td>
                  <td>{formatServerTimestamp(application.createdAt, SERVER_NOW)}</td>
                  <td className="actions-col">
                    <button
                      type="button"
                      className="table-link"
                      onClick={() => {
                        approveLeadClaimApplication(application.id, currentUser?.name || '销售总监')
                        pushToast('success', `已审批通过${application.applicantName}的${getApplicationKindText(application.kind)}。`)
                      }}
                    >
                      审批通过
                    </button>
                    <button
                      type="button"
                      className="table-link danger"
                      onClick={() => {
                        rejectLeadClaimApplication(application.id, currentUser?.name || '销售总监')
                        pushToast('warning', `已驳回${application.applicantName}的${getApplicationKindText(application.kind)}。`)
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
                <th>线索信息</th>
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
                  <td>
                    <span className="application-kind-tag">{getApplicationKindText(application.kind)}</span>
                  </td>
                  <td>{application.applicantName}</td>
                  <td>
                    <div className="application-leads">
                      {application.leadIds.map((leadId) => {
                        const lead = leads.find((item) => item.id === leadId)
                        return (
                          <div key={`${application.id}-${leadId}`} className="application-lead-chip">
                            #{leadId} {lead?.company || lead?.name || '线索'}
                          </div>
                        )
                      })}
                    </div>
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
