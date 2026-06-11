import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { ListHeaderBar } from '@/components/common/ListHeaderBar'
import { ListTableFooter } from '@/components/common/ListTableFooter'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getSolutionDetailRoute } from '@/constants/routes'
import {
  getAllProductOptions,
  getSolutionProductSummary,
  persistProductSolutions,
  readStoredProductSolutions,
  type ProductSolutionRecord,
} from '@/data/productSolutions'
import { useAppStore } from '@/store/useAppStore'

interface SolutionFormState {
  name: string
  productIds: string[]
  description: string
}

const emptyForm: SolutionFormState = {
  name: '',
  productIds: [],
  description: '',
}

const DEFAULT_PAGE_SIZE = 10

export default function ProductSolutionsPage() {
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const pushToast = useAppStore((state) => state.pushToast)
  const productOptions = useMemo(() => getAllProductOptions(), [])
  const [solutions, setSolutions] = useState<ProductSolutionRecord[]>(() => readStoredProductSolutions())
  const [keyword, setKeyword] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [formState, setFormState] = useState<SolutionFormState>(emptyForm)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pageJumpValue, setPageJumpValue] = useState('')

  useEffect(() => {
    document.title = '解决方案 - AI营销管理平台'
  }, [])

  const rows = useMemo(
    () => solutions.filter((item) => !keyword.trim() || [
      item.name,
      item.applicationScenario,
      item.remark,
      item.description,
      getSolutionProductSummary(item, productOptions),
    ].join('').includes(keyword.trim())),
    [keyword, productOptions, solutions],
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

  const allSelected = currentPageRows.length > 0 && currentPageRows.every((item) => selectedIds.includes(item.id))
  const formInvalid = !formState.name.trim()
    || !formState.description.trim()
    || formState.productIds.length === 0

  const openCreateDialog = () => {
    setFormState(emptyForm)
    setDialogOpen(true)
  }

  const handleReset = () => {
    setKeyword('')
    setSelectedIds([])
    setPage(1)
  }

  const handleCheckAll = (checked: boolean) => {
    setSelectedIds((prev) => checked
      ? [...new Set([...prev, ...currentPageRows.map((item) => item.id)])]
      : prev.filter((item) => !currentPageRows.some((row) => row.id === item)))
  }

  const handleCheckItem = (solutionId: string, checked: boolean) => {
    setSelectedIds((prev) => checked ? [...new Set([...prev, solutionId])] : prev.filter((item) => item !== solutionId))
  }

  const toggleProductSelection = (productId: string, checked: boolean) => {
    setFormState((prev) => ({
      ...prev,
      productIds: checked ? [...new Set([...prev.productIds, productId])] : prev.productIds.filter((item) => item !== productId),
    }))
  }

  const handleSubmit = () => {
    if (formInvalid) {
      pushToast('warning', '请完整填写解决方案信息，并至少选择一个产品。')
      return
    }

    const now = new Date().toISOString()
    const changedBy = currentUser?.name || '当前用户'
    const nextRecord: ProductSolutionRecord = {
      id: `SOL-${String(2001 + solutions.length).padStart(4, '0')}`,
      name: formState.name.trim(),
      productIds: formState.productIds,
      remark: '',
      description: formState.description.trim(),
      applicationScenario: '',
      createdAt: now,
      updatedAt: now,
      changeLogs: [{
        id: `solution-log-${Date.now()}`,
        createdBy: changedBy,
        createdAt: now,
        changedBy,
        changedAt: now,
        content: '创建解决方案',
      }],
    }

    const nextSolutions = [nextRecord, ...solutions]

    setSolutions(nextSolutions)
    persistProductSolutions(nextSolutions)
    setDialogOpen(false)
    setFormState(emptyForm)
    pushToast('success', '解决方案已新增。')
  }

  const handlePageJump = (value: number) => {
    if (!value || value < 1 || value > totalPages) {
      pushToast('warning', `请输入 1 到 ${totalPages} 之间的页码。`)
      return
    }
    setPage(value)
  }

  return (
    <>
      <div className="lead-page product-matrix-page">
        <ListHeaderBar
          title="解决方案"
          count={rows.length}
          keyword={keyword}
          onKeywordChange={setKeyword}
          searchPlaceholder="搜索解决方案名称/应用场景/备注"
          onReset={handleReset}
          actions={[
            { key: 'create', label: '新增解决方案', icon: <Plus size={16} />, onClick: openCreateDialog, variant: 'primary' },
          ]}
        />

        <section className="table-card">
          <div className="table-scroll">
            <table className="lead-table product-table">
              <thead>
                <tr>
                  <th className="checkbox-col">
                    <input className="table-checkbox" type="checkbox" checked={allSelected} onChange={(event) => handleCheckAll(event.target.checked)} />
                  </th>
                  <th>解决方案ID</th>
                  <th>解决方案名称</th>
                  <th>组合产品</th>
                  <th>应用场景</th>
                  <th>备注解释</th>
                  <th className="actions-col">操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className="table-empty">
                        <strong>暂无解决方案</strong>
                      </div>
                    </td>
                  </tr>
                )}

                {currentPageRows.map((solution) => (
                  <tr key={solution.id}>
                    <td className="checkbox-col">
                      <input
                        className="table-checkbox"
                        type="checkbox"
                        checked={selectedIds.includes(solution.id)}
                        onChange={(event) => handleCheckItem(solution.id, event.target.checked)}
                      />
                    </td>
                    <td className="cell-strong">{solution.id}</td>
                    <td>{solution.name}</td>
                    <td className="scenario-cell scenario-text-cell">{getSolutionProductSummary(solution, productOptions)}</td>
                    <td className="scenario-cell scenario-text-cell">{solution.applicationScenario || '未填写'}</td>
                    <td className="scenario-cell scenario-text-cell">{solution.remark || solution.description || '未填写'}</td>
                    <td className="actions-col">
                      <div className="product-actions">
                        <button type="button" className="table-link table-link-centered" onClick={() => navigate(getSolutionDetailRoute(solution.id))}>详情</button>
                      </div>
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

      <Dialog
        open={dialogOpen}
        title="新增解决方案"
        onClose={() => {
          setDialogOpen(false)
          setFormState(emptyForm)
        }}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setDialogOpen(false)
                setFormState(emptyForm)
              }}
            >
              取消
            </button>
            <button type="button" className="primary-btn" onClick={handleSubmit}>保存</button>
          </>
        )}
      >
        <div className="lead-dialog-grid two-column">
          <label className="field-block">
            <span className="field-label required">解决方案名称</span>
            <input value={formState.name} onChange={(event) => setFormState((prev) => ({ ...prev, name: event.target.value }))} placeholder="请输入解决方案名称" />
          </label>

          <label className="field-block full-span">
            <span className="field-label required">组合产品</span>
            <div className="opportunity-follow-picker-list">
              {productOptions.map((product) => (
                <label key={product.id} className="opportunity-follow-option">
                  <input
                    type="checkbox"
                    checked={formState.productIds.includes(product.id)}
                    onChange={(event) => toggleProductSelection(product.id, event.target.checked)}
                  />
                  <div>
                    <strong>{product.moduleName}</strong>
                    <span>{`${product.id} | ${product.productLine} | ${product.platform}`}</span>
                  </div>
                </label>
              ))}
            </div>
          </label>

          <label className="field-block full-span">
            <span className="field-label required">解决方案描述</span>
            <textarea rows={4} value={formState.description} onChange={(event) => setFormState((prev) => ({ ...prev, description: event.target.value }))} placeholder="请输入解决方案描述" />
          </label>
        </div>
      </Dialog>
    </>
  )
}
