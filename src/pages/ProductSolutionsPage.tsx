import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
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

  const allSelected = rows.length > 0 && rows.every((item) => selectedIds.includes(item.id))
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
  }

  const handleCheckAll = (checked: boolean) => {
    setSelectedIds(checked ? rows.map((item) => item.id) : [])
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

  return (
    <>
      <div className="lead-page product-matrix-page">
        <section className="table-card">
          <div className="table-card-header public-lead-table-header">
            <div className="title-row public-lead-title-row">
              <div className="public-lead-title-main">
                <h2>解决方案</h2>
                <span className="count-tag">共 {rows.length} 条</span>
              </div>
              <div className="toolbar-actions toolbar-actions-right public-lead-header-actions">
                <button type="button" className="primary-btn toolbar-solid-btn" onClick={openCreateDialog}>
                  <Plus size={16} />
                  <span>新增解决方案</span>
                </button>
              </div>
            </div>
            <div className="toolbar-filters public-lead-filters-inline product-filter-grid">
              <label className="search-box product-filter-field search-box-field">
                <span>关键词搜索</span>
                <div className="search-box-input-wrap">
                  <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索解决方案名称/应用场景/备注" />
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

                {rows.map((solution) => (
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
