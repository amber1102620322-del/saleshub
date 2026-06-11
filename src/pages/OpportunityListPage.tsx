import { useEffect, useMemo, useState } from 'react'
import { Download, Plus } from 'lucide-react'
import { ListHeaderBar } from '@/components/common/ListHeaderBar'
import { ListTableFooter } from '@/components/common/ListTableFooter'
import { useNavigate } from 'react-router-dom'
import { OPPORTUNITY_MY_ROUTE } from '@/constants/routes'
import { useAppStore } from '@/store/useAppStore'
import type { OpportunityStage } from '@/types/app'
import { getOpportunitySolutionName } from '@/utils/opportunity'

const DEFAULT_PAGE_SIZE = 10

export default function OpportunityListPage() {
  const navigate = useNavigate()
  const leads = useAppStore((state) => state.leads)
  const customerLeadIds = useAppStore((state) => state.customerLeadIds)
  const opportunities = useAppStore((state) => state.opportunities)
  const pushToast = useAppStore((state) => state.pushToast)

  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pageJumpValue, setPageJumpValue] = useState('')

  useEffect(() => {
    document.title = '商机列表 - AI营销管理平台'
  }, [])

  const customers = useMemo(
    () => leads.filter((item) => customerLeadIds.includes(item.id)),
    [customerLeadIds, leads],
  )
  const customerPhoneMap = useMemo(
    () => new Map(customers.map((item) => [item.id, item.phone])),
    [customers],
  )
  const customerLevelMap = useMemo(
    () => new Map(customers.map((item) => [item.id, item.level])),
    [customers],
  )

  const rows = useMemo(
    () => opportunities.filter((item) => {
      const phoneText = customerPhoneMap.get(item.customerId) || ''
      const keywordMatched = !keyword.trim() || [
        item.opportunityName,
        item.customerName,
        phoneText,
        getOpportunitySolutionName(item),
      ].join('').includes(keyword.trim())
      return keywordMatched
    }),
    [customerPhoneMap, customerLevelMap, keyword, opportunities],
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

  const handleExport = () => {
    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的商机。')
      return
    }

  const headers = ['商机 ID', '商机名称', '客户名称', '关联解决方案', '商机等级', '商机状态']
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
          </tr>`).join('')}
        </tbody>
      </table>
    `
    const blob = new Blob([`\ufeff${html}`], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `商机列表_${Date.now()}.xls`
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
        title="商机列表"
        count={rows.length}
        keyword={keyword}
        onKeywordChange={setKeyword}
        searchPlaceholder="搜索商机名称/客户名称/手机号/解决方案"
        onReset={() => {
          setKeyword('')
          setPage(1)
        }}
        actions={[
          {
            key: 'create',
            label: '新增商机',
            icon: <Plus size={16} />,
            onClick: () => navigate(OPPORTUNITY_MY_ROUTE, { state: { openCreateDialog: true } }),
            variant: 'primary',
          },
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
                  <td>
                    <span className={`status-badge ${item.status === 'closed' ? 'status-closed' : 'status-following'}`}>
                      {getOpportunityStatusText(item)}
                    </span>
                  </td>
                  <td className="actions-col">
                    <button
                      type="button"
                      className="table-link table-link-centered"
                      onClick={() => navigate(`${OPPORTUNITY_MY_ROUTE}/detail/${item.id}`)}
                    >详情</button>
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
    </div>
  )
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

function escapeCell(value: string) {
  return value
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;')
}
