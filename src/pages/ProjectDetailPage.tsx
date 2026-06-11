import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Clock3, FolderKanban, ShieldAlert } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { PROJECT_LIST_ROUTE } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { ProjectStatus, ProjectTaskStatus } from '@/types/app'
import { formatCurrency } from '@/utils/opportunity'
import {
  getProjectPaymentStatusText,
  getProjectRiskLevelText,
  getProjectRiskStatusText,
  getProjectStatusText,
  getProjectTaskStatusText,
  projectStatusOptions,
} from '@/utils/project'

type DetailDialog = 'task' | 'document' | null
type ProjectDetailTab = 'overview' | 'execution' | 'risk'

export default function ProjectDetailPage() {
  const navigate = useNavigate()
  const { projectId } = useParams()
  const projects = useAppStore((state) => state.projects)
  const patchProject = useAppStore((state) => state.patchProject)
  const createProjectTask = useAppStore((state) => state.createProjectTask)
  const updateProjectTaskStatus = useAppStore((state) => state.updateProjectTaskStatus)
  const addProjectDocumentVersion = useAppStore((state) => state.addProjectDocumentVersion)
  const pushToast = useAppStore((state) => state.pushToast)
  const currentUser = useAppStore((state) => state.currentUser)

  const [dialog, setDialog] = useState<DetailDialog>(null)
  const [taskName, setTaskName] = useState('')
  const [taskOwner, setTaskOwner] = useState('')
  const [taskDueDate, setTaskDueDate] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [documentName, setDocumentName] = useState('')
  const [documentCategory, setDocumentCategory] = useState('项目文档')
  const [documentRemark, setDocumentRemark] = useState('')
  const [activeTab, setActiveTab] = useState<ProjectDetailTab>('overview')

  const project = useMemo(
    () => projects.find((item) => item.id === projectId),
    [projectId, projects],
  )

  useEffect(() => {
    document.title = '项目详情 - AI营销管理平台'
  }, [])

  const overdueTasks = useMemo(
    () => project?.tasks.filter((item) => item.status !== 'completed' && item.dueDate < todayString()) ?? [],
    [project],
  )
  const upcomingTasks = useMemo(
    () => project?.tasks.filter((item) => item.status !== 'completed' && isWithinDays(item.dueDate, 3)) ?? [],
    [project],
  )
  const overduePayments = useMemo(
    () => project?.payments.filter((item) => item.status !== 'paid' && item.dueDate < todayString()) ?? [],
    [project],
  )
  const upcomingPayments = useMemo(
    () => project?.payments.filter((item) => item.status !== 'paid' && isWithinDays(item.dueDate, 5)) ?? [],
    [project],
  )

  if (!project) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>项目详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>未找到对应项目</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(PROJECT_LIST_ROUTE)}>返回项目列表</button>
        </div>
      </section>
    )
  }

  const completedTaskCount = project.tasks.filter((item) => item.status === 'completed').length
  const progressPercent = project.tasks.length === 0 ? 0 : Math.round((completedTaskCount / project.tasks.length) * 100)

  const openTaskDialog = () => {
    setDialog('task')
    setTaskName('')
    setTaskOwner(project.ownerName || currentUser?.name || '')
    setTaskDueDate(project.endDate)
    setTaskDescription('')
  }

  const openDocumentDialog = () => {
    setDialog('document')
    setDocumentName('')
    setDocumentCategory('项目文档')
    setDocumentRemark('')
  }

  const submitDialog = () => {
    if (dialog === 'task') {
      if (!taskName.trim() || !taskDueDate) {
        pushToast('warning', '请完整填写任务名称和截止时间。')
        return
      }
      const result = createProjectTask(project.id, {
        name: taskName.trim(),
        ownerName: taskOwner.trim(),
        dueDate: taskDueDate,
        description: taskDescription.trim(),
      })
      if (!result.created) {
        pushToast('warning', '当前项目不存在，暂无法创建任务。')
        return
      }
      pushToast('success', '任务已创建。')
    }

    if (dialog === 'document') {
      if (!documentName.trim()) {
        pushToast('warning', '请填写文档名称。')
        return
      }
      const result = addProjectDocumentVersion(project.id, {
        name: documentName.trim(),
        category: documentCategory,
        uploadedBy: currentUser?.name || '当前用户',
        remark: documentRemark.trim() || '手动上传文档版本',
      })
      if (!result.created) {
        pushToast('warning', '当前项目不存在，暂无法上传文档。')
        return
      }
      pushToast('success', '文档版本已上传。')
    }

    setDialog(null)
  }

  const updateTaskStatus = (taskId: string, status: ProjectTaskStatus) => {
    const result = updateProjectTaskStatus(project.id, taskId, status)
    if (!result.updated) {
      pushToast('warning', '任务状态未更新，请稍后重试。')
      return
    }
    pushToast('success', '任务状态已更新。')
  }

  const handleDownload = (documentId: string) => {
    const target = project.documents.find((item) => item.id === documentId)
    if (!target) {
      pushToast('warning', '未找到对应文档。')
      return
    }
    const content = [
      `文档名称：${target.name}`,
      `分类：${target.category}`,
      `最新版本：${target.latestVersion}`,
      `上传人：${target.uploadedBy}`,
      `版本记录：${target.versions.map((item) => `${item.version}(${item.uploadedBy})`).join(' / ')}`,
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${target.name}.txt`
    link.click()
    URL.revokeObjectURL(url)
    pushToast('success', '文档已下载。')
  }

  return (
    <div className="opportunity-detail-page project-detail-page">
      <section className="detail-summary-card">
        <div className="detail-summary-main">
          <div className="detail-summary-copy">
            <div className="detail-summary-title-row">
              <h1>{project.name}</h1>
              <span className="status-badge status-following">{getProjectStatusText(project.status)}</span>
            </div>
            <div className="detail-summary-meta">
              <span>客户：{project.customerName}</span>
              <span className="detail-divider-dot" />
              <span>关联商机：{project.opportunityName}</span>
              <span className="detail-divider-dot" />
              <span>负责人：{project.ownerName || '待分配'}</span>
              <span className="detail-divider-dot" />
              <span>{project.startDate} 至 {project.endDate}</span>
            </div>
          </div>
        </div>
        <div className="detail-summary-actions">
          <button type="button" className="secondary-btn" onClick={() => navigate(PROJECT_LIST_ROUTE)}>返回列表</button>
          <label className="project-status-select">
            <span>项目状态</span>
            <select value={project.status} onChange={(event) => patchProject(project.id, { status: event.target.value as ProjectStatus })}>
              {projectStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <div className="detail-tabs">
        <button type="button" className={`detail-tab ${activeTab === 'overview' ? 'is-active' : ''}`} onClick={() => setActiveTab('overview')}>项目概览</button>
        <button type="button" className={`detail-tab ${activeTab === 'execution' ? 'is-active' : ''}`} onClick={() => setActiveTab('execution')}>任务文档</button>
        <button type="button" className={`detail-tab ${activeTab === 'risk' ? 'is-active' : ''}`} onClick={() => setActiveTab('risk')}>风险回款</button>
      </div>

      <div className="detail-tab-panel">
        {activeTab === 'overview' && (
          <div className="project-board-grid">
            <section className="detail-side-column">
              <div className="detail-insight-card">
                <div className="detail-section-title">
                  <FolderKanban size={18} />
                  <span>项目基本信息</span>
                </div>
                <div className="detail-insight-grid">
                  <InsightItem label="项目名称" value={project.name} />
                  <InsightItem label="客户名称" value={project.customerName} />
                  <InsightItem label="关联商机" value={project.opportunityName} />
                  <InsightItem label="项目负责人" value={project.ownerName || '待分配'} />
                  <InsightItem label="开始时间" value={project.startDate} />
                  <InsightItem label="结束时间" value={project.endDate} />
                </div>
                <div className="detail-suggestion-box">{project.description}</div>
              </div>
            </section>

            <section className="detail-timeline-card">
              <div className="detail-section-title">
                <Clock3 size={18} />
                <span>进度跟踪</span>
              </div>
              <div className="project-progress-panel">
                <div className="project-progress-head">
                  <strong>整体进度 {progressPercent}%</strong>
                  <span>{completedTaskCount}/{project.tasks.length} 任务已完成</span>
                </div>
                <div className="project-progress-bar">
                  <span style={{ width: `${progressPercent}%` }} />
                </div>
                <div className="project-progress-grid">
                  <ProgressCard label="即将到期任务" value={`${upcomingTasks.length} 个`} />
                  <ProgressCard label="逾期任务" value={`${overdueTasks.length} 个`} />
                  <ProgressCard label="待回款节点" value={`${project.payments.filter((item) => item.status !== 'paid').length} 个`} />
                  <ProgressCard label="文档数量" value={`${project.documents.length} 份`} />
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'execution' && (
          <section className="project-detail-stack">
            <div className="table-card">
              <div className="table-card-header">
                <div className="title-row">
                  <h2>任务分配</h2>
                  <span className="count-tag">{project.tasks.length} 个任务</span>
                </div>
                <button type="button" className="primary-btn" onClick={openTaskDialog}>创建任务</button>
              </div>
              <div className="table-scroll">
                <table className="lead-table">
                  <thead>
                    <tr>
                      <th>任务名称</th>
                      <th>负责人</th>
                      <th>截止时间</th>
                      <th>状态</th>
                      <th className="actions-col">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.tasks.length === 0 && (
                      <tr>
                        <td colSpan={5}><div className="table-empty"><strong>暂无任务</strong></div></td>
                      </tr>
                    )}
                    {project.tasks.map((task) => (
                      <tr key={task.id}>
                        <td className="cell-strong">
                          {task.name}
                          {task.description && <div className="cell-sub-copy">{task.description}</div>}
                        </td>
                        <td>{task.ownerName || '待分配'}</td>
                        <td>{task.dueDate}</td>
                        <td><span className="status-badge status-following">{getProjectTaskStatusText(task.status)}</span></td>
                        <td className="actions-col">
                          <button type="button" className="table-link" onClick={() => updateTaskStatus(task.id, 'pending')}>待开始</button>
                          <button type="button" className="table-link" onClick={() => updateTaskStatus(task.id, 'in_progress')}>进行中</button>
                          <button type="button" className="table-link" onClick={() => updateTaskStatus(task.id, 'completed')}>已完成</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="table-card">
              <div className="table-card-header">
                <div className="title-row">
                  <h2>文档管理</h2>
                  <span className="count-tag">{project.documents.length} 份文档</span>
                </div>
                <button type="button" className="primary-btn" onClick={openDocumentDialog}>上传文档</button>
              </div>
              <div className="table-scroll">
                <table className="lead-table">
                  <thead>
                    <tr>
                      <th>文档名称</th>
                      <th>分类</th>
                      <th>最新版本</th>
                      <th>上传人</th>
                      <th className="actions-col">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.documents.length === 0 && (
                      <tr>
                        <td colSpan={5}><div className="table-empty"><strong>暂无项目文档</strong></div></td>
                      </tr>
                    )}
                    {project.documents.map((item) => (
                      <tr key={item.id}>
                        <td className="cell-strong">
                          {item.name}
                          <div className="project-version-row">
                            {item.versions.map((version) => <span key={version.id} className="detail-tag">{version.version}</span>)}
                          </div>
                        </td>
                        <td>{item.category}</td>
                        <td>{item.latestVersion}</td>
                        <td>{item.uploadedBy}</td>
                        <td className="actions-col">
                          <button type="button" className="table-link" onClick={() => handleDownload(item.id)}>下载</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'risk' && (
          <div className="opportunity-bottom-grid">
            <section className="table-card">
              <div className="table-card-header">
                <div className="title-row">
                  <h2>风险预警</h2>
                  <span className="count-tag">{project.risks.length} 项风险</span>
                </div>
              </div>
              <div className="project-warning-list">
                {(overdueTasks.length > 0 || overduePayments.length > 0) && (
                  <div className="project-warning-card is-danger">
                    <AlertTriangle size={16} />
                    <div>
                      <strong>存在逾期提醒</strong>
                      <span>逾期任务 {overdueTasks.length} 个，逾期回款 {overduePayments.length} 个。</span>
                    </div>
                  </div>
                )}
                {(upcomingTasks.length > 0 || upcomingPayments.length > 0) && (
                  <div className="project-warning-card">
                    <ShieldAlert size={16} />
                    <div>
                      <strong>近期事项待关注</strong>
                      <span>3 天内到期任务 {upcomingTasks.length} 个，5 天内回款节点 {upcomingPayments.length} 个。</span>
                    </div>
                  </div>
                )}
              </div>
              <div className="table-scroll">
                <table className="lead-table">
                  <thead>
                    <tr>
                      <th>风险名称</th>
                      <th>等级</th>
                      <th>状态</th>
                      <th>负责人</th>
                      <th>处理方案</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.risks.length === 0 && (
                      <tr>
                        <td colSpan={5}><div className="table-empty"><strong>暂无风险</strong></div></td>
                      </tr>
                    )}
                    {project.risks.map((item) => (
                      <tr key={item.id}>
                        <td className="cell-strong">{item.title}</td>
                        <td>{getProjectRiskLevelText(item.level)}</td>
                        <td>{getProjectRiskStatusText(item.status)}</td>
                        <td>{item.ownerName}</td>
                        <td>{item.mitigationPlan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="table-card">
              <div className="table-card-header">
                <div className="title-row">
                  <h2>回款管理</h2>
                  <span className="count-tag">{project.payments.length} 个节点</span>
                </div>
              </div>
              <div className="table-scroll">
                <table className="lead-table">
                  <thead>
                    <tr>
                      <th>阶段</th>
                      <th>金额</th>
                      <th>应回款日期</th>
                      <th>状态</th>
                      <th>实收日期</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.payments.length === 0 && (
                      <tr>
                        <td colSpan={5}><div className="table-empty"><strong>暂无回款节点</strong></div></td>
                      </tr>
                    )}
                    {project.payments.map((item) => (
                      <tr key={item.id}>
                        <td className="cell-strong">{item.phase}</td>
                        <td>{formatCurrency(item.amount)}</td>
                        <td>{item.dueDate}</td>
                        <td>{getProjectPaymentStatusText(item.status)}</td>
                        <td>{item.receivedAt || '未回款'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>

      <Dialog
        open={dialog !== null}
        title={dialog === 'task' ? '创建任务' : '上传文档'}
        onClose={() => setDialog(null)}
        panelClassName="dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialog(null)}>取消</button>
            <button type="button" className="primary-btn" onClick={submitDialog}>
              {dialog === 'task' ? '创建任务' : '保存文档'}
            </button>
          </>
        )}
      >
        <div className="dialog-stack">
          {dialog === 'task' ? (
            <div className="dialog-form-stack">
              <label className="field-block">
                <span>任务名称</span>
                <input value={taskName} onChange={(event) => setTaskName(event.target.value)} placeholder="请输入任务名称" />
              </label>
              <label className="field-block">
                <span>负责人</span>
                <input value={taskOwner} onChange={(event) => setTaskOwner(event.target.value)} placeholder="请输入负责人" />
              </label>
              <label className="field-block">
                <span>截止时间</span>
                <input type="date" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} />
              </label>
              <label className="field-block">
                <span>任务说明</span>
                <textarea value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} placeholder="请输入任务说明" />
              </label>
            </div>
          ) : (
            <div className="dialog-form-stack">
              <label className="field-block">
                <span>文档名称</span>
                <input value={documentName} onChange={(event) => setDocumentName(event.target.value)} placeholder="请输入文档名称" />
              </label>
              <label className="field-block">
                <span>文档分类</span>
                <input value={documentCategory} onChange={(event) => setDocumentCategory(event.target.value)} placeholder="请输入文档分类" />
              </label>
              <label className="field-block">
                <span>版本备注</span>
                <textarea value={documentRemark} onChange={(event) => setDocumentRemark(event.target.value)} placeholder="请输入版本备注" />
              </label>
            </div>
          )}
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

function ProgressCard({ label, value }: { label: string, value: string }) {
  return (
    <div className="project-progress-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function todayString() {
  return new Date().toISOString().slice(0, 10)
}

function isWithinDays(date: string, days: number) {
  const target = new Date(date)
  const now = new Date()
  const diff = target.getTime() - now.getTime()
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000
}
