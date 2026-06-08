import { useEffect, useMemo } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { SERVER_NOW, formatServerTimestamp } from '@/utils/date'
import { getCustomerSalesName, getCustomerStatusText, mapLeadStatusToCustomerStatus } from '@/utils/customer'

export default function CustomerApplicationsPage() {
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const customerApplications = useAppStore((state) => state.customerApplications)
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const approveCustomerClaimApplication = useAppStore((state) => state.approveCustomerClaimApplication)
  const rejectCustomerClaimApplication = useAppStore((state) => state.rejectCustomerClaimApplication)
  const pushToast = useAppStore((state) => state.pushToast)

  useEffect(() => {
    document.title = '客户申请 - AI营销管理平台'
  }, [])

  const customerIdSet = useMemo(() => new Set(customerLeadIds), [customerLeadIds])
  const pendingApplications = useMemo(
    () => customerApplications
      .filter((item) => ['transfer', 'abandon'].includes(item.kind) && item.status === 'pending' && item.customerIds.every((id) => customerIdSet.has(id)))
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    [customerApplications, customerIdSet],
  )
  const historyApplications = useMemo(
    () => customerApplications
      .filter((item) => ['transfer', 'abandon'].includes(item.kind) && item.status !== 'pending' && item.customerIds.every((id) => customerIdSet.has(id)))
      .sort((left, right) => new Date(right.reviewedAt || right.createdAt).getTime() - new Date(left.reviewedAt || left.createdAt).getTime()),
    [customerApplications, customerIdSet],
  )

  if (!isDirectorTestView) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>客户申请</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>当前仅销售总监测试视角可查看客户流转申请。</strong>
        </div>
      </section>
    )
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>客户申请说明</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>客户领取入库现已改为二次确认后直接生效，不再需要销售总监审批。</strong>
          <p>当前页面仅审批客户转派和放弃申请。</p>
        </div>
      </section>

      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>待审批客户申请</h2>
            <span className="count-tag">共 {pendingApplications.length} 条</span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>申请类型</th>
                <th>申请人</th>
                <th>客户信息</th>
                <th>申请理由</th>
                <th>申请时间</th>
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {pendingApplications.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="table-empty">
                      <strong>当前没有待审批的客户申请</strong>
                    </div>
                  </td>
                </tr>
              )}

              {pendingApplications.map((application) => (
                <tr key={application.id}>
                  <td>{application.kind === 'abandon' ? '放弃申请' : '转派申请'}</td>
                  <td className="cell-strong">{application.applicantName}</td>
                  <td>
                    <div className="application-leads">
                      {application.customerIds.map((customerId) => {
                        const customer = leads.find((item) => item.id === customerId)
                        return (
                          <div key={`${application.id}-${customerId}`} className="application-lead-chip">
                            KH{`${customerId}`.padStart(4, '0')} {customer?.company || customer?.name || '客户'} / {customer ? getCustomerSalesName(customer) : '未分配'}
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
                        approveCustomerClaimApplication(application.id, currentUser?.name || '销售总监')
                        pushToast('success', `已审批通过 ${application.applicantName} 的客户${application.kind === 'abandon' ? '放弃' : '转派'}申请。`)
                      }}
                    >
                      审批通过
                    </button>
                    <button
                      type="button"
                      className="table-link danger"
                      onClick={() => {
                        rejectCustomerClaimApplication(application.id, currentUser?.name || '销售总监')
                        pushToast('warning', `已驳回 ${application.applicantName} 的客户${application.kind === 'abandon' ? '放弃' : '转派'}申请。`)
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
                <th>客户信息</th>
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
                  <td>{application.kind === 'abandon' ? '放弃申请' : '转派申请'}</td>
                  <td>{application.applicantName}</td>
                  <td>
                    <div className="application-leads">
                      {application.customerIds.map((customerId) => {
                        const customer = leads.find((item) => item.id === customerId)
                        const customerStatus = customer ? getCustomerStatusText(mapLeadStatusToCustomerStatus(customer.status)) : '未知'
                        return (
                          <div key={`${application.id}-${customerId}`} className="application-lead-chip">
                            KH{`${customerId}`.padStart(4, '0')} {customer?.company || customer?.name || '客户'} / {customerStatus}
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
