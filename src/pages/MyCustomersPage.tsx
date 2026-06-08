import { useEffect, useMemo, useState } from 'react'
import { ArrowRightLeft, Download, MoreVertical, RefreshCw, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getMarketingCustomerDetailRoute } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { LeadItem, LeadLevel } from '@/types/app'
import { SERVER_NOW, formatServerTimestamp, toDateInputValue } from '@/utils/date'
import {
  type CustomerStatus,
  customerStatusOptions,
  getCustomerOpportunityCount,
  getCustomerSalesName,
  mapCustomerStatusToLeadStatus,
  mapLeadStatusToCustomerStatus,
} from '@/utils/customer'

type CustomerFormState = {
  company: string
  contact: string
  phone: string
  level: LeadLevel
  status: CustomerStatus
  owner: string
  industry: string
  firstContactDate: string
  remark: string
}

const emptyEditForm: CustomerFormState = {
  company: '',
  contact: '',
  phone: '',
  level: 'A',
  status: 'potential',
  owner: '',
  industry: '',
  firstContactDate: toDateInputValue(SERVER_NOW),
  remark: '',
}

export default function MyCustomersPage() {
  const navigate = useNavigate()
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const currentUser = useAppStore((state) => state.currentUser)
  const isDirectorTestView = useAppStore((state) => state.isDirectorTestView)
  const toggleDirectorTestView = useAppStore((state) => state.toggleDirectorTestView)
  const updateLead = useAppStore((state) => state.updateLead)
  const submitCustomerTransferApplications = useAppStore((state) => state.submitCustomerTransferApplications)
  const submitCustomerAbandonApplications = useAppStore((state) => state.submitCustomerAbandonApplications)
  const pushToast = useAppStore((state) => state.pushToast)

  const [keyword, setKeyword] = useState('')
  const [dialogMode, setDialogMode] = useState<'edit' | 'transfer' | 'abandon' | null>(null)
  const [activeCustomer, setActiveCustomer] = useState<LeadItem | null>(null)
  const [customerForm, setCustomerForm] = useState<CustomerFormState>(emptyEditForm)
  const [transferOwner, setTransferOwner] = useState('')
  const [actionMenuOpen, setActionMenuOpen] = useState(false)

  useEffect(() => {
    document.title = '我的客户 - AI营销管理平台'
  }, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.closest('.public-lead-menu')) {
        setActionMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const ownerOptions = useMemo(() => {
    const owners = new Set<string>()
    leads.forEach((item) => {
      if (item.customerOwnerName) {
        owners.add(item.customerOwnerName)
      }
      if (item.owner) {
        owners.add(item.owner)
      }
    })
    if (currentUser?.name) {
      owners.add(currentUser.name)
    }
    return Array.from(owners).sort((left, right) => left.localeCompare(right, 'zh-CN'))
  }, [currentUser?.name, leads])

  const visibleCustomers = useMemo(() => {
    const customerIdSet = new Set(customerLeadIds)

    return leads.filter((item) => {
      if (!customerIdSet.has(item.id) || item.customerBelongStatus !== 'assigned') {
        return false
      }

      if (!isDirectorTestView && item.customerOwnerName !== currentUser?.name) {
        return false
      }

      const customerStatus = mapLeadStatusToCustomerStatus(item.status)
      const keywordMatched = !keyword.trim() || [
        `${item.id}`,
        item.company,
        item.name,
        item.phone,
        item.customerOwnerName,
      ].join(' ').toLowerCase().includes(keyword.trim().toLowerCase())
      return keywordMatched && !!customerStatus
    }).sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
  }, [currentUser?.name, customerLeadIds, isDirectorTestView, keyword, leads])
  const submitDisabled = !customerForm.company.trim() || !customerForm.contact.trim() || !/^\d{11}$/.test(customerForm.phone)

  const openTransferDialog = (customer: LeadItem) => {
    setDialogMode('transfer')
    setActiveCustomer(customer)
    setTransferOwner(customer.customerOwnerName || ownerOptions[0] || '')
  }

  const handleSubmitCustomer = () => {
    if (!activeCustomer || submitDisabled) {
      pushToast('warning', '请补充客户名称、联系人和正确的手机号。')
      return
    }

    updateLead(activeCustomer.id, {
      ...activeCustomer,
      name: customerForm.contact.trim(),
      phone: customerForm.phone.trim(),
      company: customerForm.company.trim(),
      customerOwnerName: customerForm.owner.trim() || currentUser?.name || '待分配',
      customerBelongStatus: 'assigned',
      customerPendingApplicantName: '',
      level: customerForm.level,
      status: mapCustomerStatusToLeadStatus(customerForm.status),
      firstContactDate: customerForm.firstContactDate,
      industry: customerForm.industry.trim(),
      remark: customerForm.remark.trim(),
    })
    pushToast('success', '客户信息已更新。')
    setDialogMode(null)
    setActiveCustomer(null)
  }

  const handleTransferSubmit = () => {
    if (!activeCustomer || !transferOwner) {
      pushToast('warning', '请选择转派销售。')
      return
    }

    const result = submitCustomerTransferApplications(
      [activeCustomer.id],
      currentUser?.name || '当前用户',
      transferOwner,
      `申请将客户转派给 ${transferOwner}`,
    )
    if (result.createdCount === 0) {
      pushToast('warning', '当前客户已存在待审批转派申请，或暂不能重复转派。')
      return
    }
    pushToast('success', '客户转派申请已提交，待销售总监审批后生效。')

    setDialogMode(null)
    setActiveCustomer(null)
  }

  const handleAbandonSubmit = () => {
    if (!activeCustomer) {
      return
    }

    const result = submitCustomerAbandonApplications(
      [activeCustomer.id],
      currentUser?.name || '当前用户',
      '申请放弃当前客户并回流客户公海',
    )
    if (result.createdCount === 0) {
      pushToast('warning', '当前客户已存在待审批放弃申请，或暂不能重复提交。')
      return
    }
    pushToast('success', '客户放弃申请已提交，待销售总监审批后回流到客户公海。')

    setDialogMode(null)
    setActiveCustomer(null)
  }

  const handleExport = () => {
    if (visibleCustomers.length === 0) {
      pushToast('warning', '当前没有可导出的客户数据。')
      return
    }
    downloadCustomerExcel(visibleCustomers)
    pushToast('success', `已导出 ${visibleCustomers.length} 条客户数据。`)
  }

  const handleReset = () => {
    setKeyword('')
  }

  return (
    <div className="lead-page">
      <section className="table-card">
        <div className="table-card-header public-lead-table-header my-customers-filter-header">
          <div className="public-lead-menu my-customers-export-menu">
            <button
              type="button"
              className="icon-btn"
              aria-label="更多操作"
              title="更多操作"
              onClick={() => setActionMenuOpen((prev) => !prev)}
            >
              <MoreVertical size={16} />
            </button>
            {actionMenuOpen && (
              <div className="public-lead-menu-panel">
                <button
                  type="button"
                  className="dropdown-link"
                  onClick={() => {
                    setActionMenuOpen(false)
                    handleExport()
                  }}
                >
                  <Download size={16} />
                  <span>批量导出</span>
                </button>
              </div>
            )}
          </div>
          <div className="title-row public-lead-title-row">
            <div className="public-lead-title-main">
              <h2>筛选条件</h2>
              <span className="count-tag">共 {visibleCustomers.length} 条</span>
            </div>
          </div>

          <div className="toolbar-filters public-lead-filters-inline">
            <label className="search-box product-filter-field search-box-field">
              <span>关键词搜索</span>
              <div className="search-box-input-wrap">
                <Search size={16} />
                <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索客户ID/名称/联系人/手机号" />
              </div>
            </label>
            <button
              type="button"
              className="icon-btn"
              onClick={handleReset}
              aria-label="一键重置"
              title="一键重置"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
      </section>

      <section className="table-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>我的客户</h2>
            <button type="button" className="count-tag count-tag-action" onClick={toggleDirectorTestView}>
              当前用户：{currentUser?.name || '未登录'} {isDirectorTestView ? '· 销售总监视角' : '· 点击切换销售总监视角'}
            </button>
            <span className="count-tag">共 {visibleCustomers.length} 条</span>
          </div>
        </div>

        <div className="table-scroll">
          <table className="lead-table">
            <thead>
              <tr>
                <th>客户ID</th>
                <th>客户名称</th>
                <th>联系人</th>
                <th>手机号</th>
                <th>已挂载商机</th>
                <th>最近跟进时间</th>
                {isDirectorTestView && <th>客户销售</th>}
                <th className="actions-col">操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleCustomers.length === 0 && (
                <tr>
                  <td colSpan={7 + (isDirectorTestView ? 1 : 0)}>
                    <div className="table-empty">
                      <strong>暂无符合条件的客户</strong>
                    </div>
                  </td>
                </tr>
              )}

              {visibleCustomers.map((customer) => {
                const latestFollowAt = customer.followRecords[0]?.eventTime || customer.updatedAt
                return (
                  <tr key={customer.id}>
                    <td className="cell-strong">KH{`${customer.id}`.padStart(4, '0')}</td>
                    <td className="cell-strong">{customer.company || '未命名客户'}</td>
                    <td>{customer.name || '未填写'}</td>
                    <td>{customer.phone}</td>
                    <td>{getCustomerOpportunityCount(customer)}</td>
                    <td>{formatServerTimestamp(latestFollowAt, SERVER_NOW)}</td>
                    {isDirectorTestView && <td>{getCustomerSalesName(customer)}</td>}
                    <td className="actions-col">
                      <button type="button" className="table-link" onClick={() => navigate(getMarketingCustomerDetailRoute(customer.id))}>详情</button>
                      <button type="button" className="table-link" onClick={() => openTransferDialog(customer)}>转派</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={dialogMode === 'edit'}
        title="编辑客户"
        onClose={() => setDialogMode(null)}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogMode(null)}>取消</button>
            <button type="button" className="primary-btn" onClick={handleSubmitCustomer} disabled={submitDisabled}>确定</button>
          </>
        )}
      >
        <div className="lead-dialog-form-shell">
          <div className="lead-dialog-grid">
            <label className="field-block compact">
              <span className="field-label required">客户名称</span>
              <input value={customerForm.company} onChange={(event) => setCustomerForm((prev) => ({ ...prev, company: event.target.value }))} />
            </label>
            <label className="field-block compact">
              <span className="field-label required">联系人</span>
              <input value={customerForm.contact} onChange={(event) => setCustomerForm((prev) => ({ ...prev, contact: event.target.value }))} />
            </label>
            <label className="field-block compact">
              <span className="field-label required">手机号</span>
              <input value={customerForm.phone} onChange={(event) => setCustomerForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, '').slice(0, 11) }))} />
            </label>
            <label className="field-block compact">
              <span className="field-label">客户等级</span>
              <select value={customerForm.level} onChange={(event) => setCustomerForm((prev) => ({ ...prev, level: event.target.value as LeadLevel }))}>
                {['S', 'A', 'B', 'C', 'D'].map((item) => <option key={item} value={item}>{item}级</option>)}
              </select>
            </label>
            <label className="field-block compact">
              <span className="field-label">合作状态</span>
              <select value={customerForm.status} onChange={(event) => setCustomerForm((prev) => ({ ...prev, status: event.target.value as CustomerStatus }))}>
                {customerStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label className="field-block compact">
              <span className="field-label">客户销售</span>
              <select value={customerForm.owner} onChange={(event) => setCustomerForm((prev) => ({ ...prev, owner: event.target.value }))}>
                {ownerOptions.map((owner) => <option key={owner} value={owner}>{owner}</option>)}
              </select>
            </label>
            <label className="field-block compact">
              <span className="field-label">首次建联时间</span>
              <input type="date" value={customerForm.firstContactDate} onChange={(event) => setCustomerForm((prev) => ({ ...prev, firstContactDate: event.target.value }))} />
            </label>
            <label className="field-block compact">
              <span className="field-label">行业分类</span>
              <input value={customerForm.industry} onChange={(event) => setCustomerForm((prev) => ({ ...prev, industry: event.target.value }))} />
            </label>
            <label className="field-block compact full-span">
              <span className="field-label">备注说明</span>
              <textarea value={customerForm.remark} onChange={(event) => setCustomerForm((prev) => ({ ...prev, remark: event.target.value }))} rows={4} />
            </label>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={dialogMode === 'transfer'}
        title="客户转派"
        onClose={() => setDialogMode(null)}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogMode(null)}>取消</button>
            <button type="button" className="primary-btn" onClick={handleTransferSubmit}>
              <ArrowRightLeft size={16} />
              <span>确认转派</span>
            </button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>转派客户</strong>
            {`确认提交该客户的转派申请吗？销售总监审批通过后，将转派给 ${transferOwner || '目标销售'}。`}
          </div>
          <div className="dialog-form-stack">
            <div className="field-block">
              <span className="field-label">目标销售</span>
              <select value={transferOwner} onChange={(event) => setTransferOwner(event.target.value)}>
                {ownerOptions.map((owner) => <option key={owner} value={owner}>{owner}</option>)}
              </select>
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={dialogMode === 'abandon'}
        title="放弃客户"
        onClose={() => setDialogMode(null)}
        panelClassName="dialog-panel-sm dialog-panel-regular"
        bodyClassName="dialog-body-regular"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setDialogMode(null)}>取消</button>
            <button type="button" className="primary-btn danger-btn" onClick={handleAbandonSubmit}>确认提交</button>
          </>
        )}
      >
        <div className="dialog-stack">
          <div className="dialog-intro-card">
            <strong>放弃客户</strong>
            {`确认提交该客户的放弃申请吗？销售总监审批通过后，“${activeCustomer?.company || activeCustomer?.name || '当前客户'}”将回流到客户公海。`}
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function downloadCustomerExcel(rows: LeadItem[]) {
  const headers = ['客户ID', '客户名称', '联系人', '手机号', '客户销售']
  const lines = rows.map((item) => {
    return [
      `KH${`${item.id}`.padStart(4, '0')}`,
      item.company || '',
      item.name || '',
      item.phone || '',
      item.customerOwnerName || '未分配',
    ].join(',')
  })

  const content = [headers.join(','), ...lines].join('\n')
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `我的客户-${toDateInputValue(SERVER_NOW)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
