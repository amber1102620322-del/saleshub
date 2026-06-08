import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { PRODUCT_SOLUTIONS_ROUTE } from '@/constants/routes'
import {
  getAllProductOptions,
  getSolutionProducts,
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

type SolutionDetailSectionTab = 'basic' | 'change'

function createEditForm(solution: ProductSolutionRecord): SolutionFormState {
  return {
    name: solution.name,
    productIds: solution.productIds,
    description: solution.description,
  }
}

function formatDateTimeText(value: string) {
  if (!value) return '未填写'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { hour12: false })
}

export default function ProductSolutionDetailPage() {
  const { solutionId } = useParams()
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const pushToast = useAppStore((state) => state.pushToast)
  const productOptions = useMemo(() => getAllProductOptions(), [])
  const sourceSolution = useMemo(() => readStoredProductSolutions().find((item) => item.id === solutionId) ?? null, [solutionId])
  const [solution, setSolution] = useState<ProductSolutionRecord | null>(sourceSolution)
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState<SolutionFormState | null>(sourceSolution ? createEditForm(sourceSolution) : null)
  const [activeSectionTab, setActiveSectionTab] = useState<SolutionDetailSectionTab>('basic')

  useEffect(() => {
    setSolution(sourceSolution)
    setEditForm(sourceSolution ? createEditForm(sourceSolution) : null)
  }, [sourceSolution])

  useEffect(() => {
    document.title = solution ? `${solution.name} - 解决方案详情` : '解决方案详情 - AI营销管理平台'
  }, [solution])

  if (!solution || !editForm) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>解决方案详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>未找到对应解决方案</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(PRODUCT_SOLUTIONS_ROUTE)}>返回解决方案列表</button>
        </div>
      </section>
    )
  }

  const relatedProducts = getSolutionProducts(solution, productOptions)
  const formInvalid = !editForm.name.trim()
    || !editForm.description.trim()
    || editForm.productIds.length === 0

  const handleCloseDialog = () => {
    setEditOpen(false)
    setEditForm(createEditForm(solution))
  }

  const toggleProductSelection = (productId: string, checked: boolean) => {
    setEditForm((prev) => (prev ? {
      ...prev,
      productIds: checked ? [...new Set([...prev.productIds, productId])] : prev.productIds.filter((item) => item !== productId),
    } : prev))
  }

  const handleSaveEdit = () => {
    if (formInvalid) {
      pushToast('warning', '请完整填写解决方案信息，并至少选择一个产品。')
      return
    }

    const changedFields: string[] = []
    if (solution.name !== editForm.name.trim()) changedFields.push('解决方案名称')
    if (solution.description !== editForm.description.trim()) changedFields.push('解决方案描述')
    if ([...solution.productIds].sort().join('|') !== [...editForm.productIds].sort().join('|')) changedFields.push('包含产品列表')

    if (changedFields.length === 0) {
      pushToast('warning', '当前没有可保存的变更。')
      return
    }

    const now = new Date().toISOString()
    const changedBy = currentUser?.name || '当前用户'
    const nextSolution: ProductSolutionRecord = {
      ...solution,
      name: editForm.name.trim(),
      description: editForm.description.trim(),
      productIds: editForm.productIds,
      updatedAt: now,
      changeLogs: [
        {
          id: `solution-log-${Date.now()}`,
          createdBy: solution.changeLogs[solution.changeLogs.length - 1]?.createdBy || changedBy,
          createdAt: solution.createdAt,
          changedBy,
          changedAt: now,
          content: `更新${changedFields.join('、')}`,
        },
        ...solution.changeLogs,
      ],
    }

    const allSolutions = readStoredProductSolutions()
    persistProductSolutions(allSolutions.map((item) => item.id === nextSolution.id ? nextSolution : item))
    setSolution(nextSolution)
    setEditForm(createEditForm(nextSolution))
    setEditOpen(false)
    pushToast('success', '解决方案已更新。')
  }

  const basicInfoItems: Array<{ label: string, value: string, full?: boolean }> = [
    { label: '解决方案名称', value: solution.name },
    { label: '解决方案描述', value: solution.description, full: true },
    { label: '应用场景', value: solution.applicationScenario, full: true },
    { label: '备注解释', value: solution.remark, full: true },
    { label: '包含产品数量', value: `${solution.productIds.length} 个` },
    { label: '最近更新时间', value: formatDateTimeText(solution.updatedAt) },
  ]

  return (
    <>
      <div className="product-detail-page">
        <section className="product-detail-hero">
          <div className="product-detail-main">
            <div className="product-detail-id">解决方案ID：{solution.id}</div>
            <div className="product-detail-title-row">
              <h1>{solution.name}</h1>
            </div>
          </div>

          <div className="product-detail-actions">
            <button type="button" className="secondary-btn" onClick={() => navigate(PRODUCT_SOLUTIONS_ROUTE)}>
              <ArrowLeft size={16} />
              <span>返回列表</span>
            </button>
            <button type="button" className="primary-btn" onClick={() => setEditOpen(true)}>
              <Pencil size={16} />
              <span>编辑解决方案</span>
            </button>
          </div>
        </section>

        <div className="product-detail-grid product-detail-grid-basic">
          <div className="product-detail-stack">
            <section className="table-card product-detail-card">
              <div className="table-card-header">
                <div className="detail-card-actions solution-detail-toolbar">
                  <button
                    type="button"
                    className={`detail-tab ${activeSectionTab === 'basic' ? 'is-active' : ''}`}
                    onClick={() => setActiveSectionTab('basic')}
                  >
                    基本信息
                  </button>
                  <button
                    type="button"
                    className={`detail-tab ${activeSectionTab === 'change' ? 'is-active' : ''}`}
                    onClick={() => setActiveSectionTab('change')}
                  >
                    变更记录
                  </button>
                </div>
              </div>
              {activeSectionTab === 'basic' ? (
                <div className="product-kv-grid">
                  {basicInfoItems.map((item) => (
                    <div key={item.label} className={`product-kv-item ${item.full ? 'full-span' : ''}`}>
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="product-change-list">
                  {solution.changeLogs.map((item) => (
                    <article key={item.id} className="product-change-item">
                      <div className="product-change-grid">
                        <div className="product-change-field">
                          <span>创建人</span>
                          <strong>{item.createdBy}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>创建时间</span>
                          <strong>{formatDateTimeText(item.createdAt)}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>变更人</span>
                          <strong>{item.changedBy}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>变更时间</span>
                          <strong>{formatDateTimeText(item.changedAt)}</strong>
                        </div>
                        <div className="product-change-field product-change-field-full">
                          <span>变更内容</span>
                          <strong>{item.content}</strong>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="table-card product-detail-card">
              <div className="table-card-header">
                <div className="title-row">
                  <h2>包含产品</h2>
                </div>
              </div>
              <div className="solution-product-list">
                {relatedProducts.map((item) => (
                  <article key={item.id} className="solution-product-item">
                    <div className="solution-product-main">
                      <strong>{item.moduleName}</strong>
                      <span>{item.id}</span>
                    </div>
                    <div className="solution-product-meta">
                      <span>产品线：{item.productLine}</span>
                      <span>产品形态：{item.formFactor}</span>
                      <span>产品负责人：{item.versions[0]?.owner || '未填写'}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>

      <Dialog
        open={editOpen}
        title="编辑解决方案"
        onClose={handleCloseDialog}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={handleCloseDialog}>取消</button>
            <button type="button" className="primary-btn" onClick={handleSaveEdit} disabled={formInvalid}>保存</button>
          </>
        )}
      >
        <div className="lead-dialog-grid two-column">
          <label className="field-block">
            <span className="field-label required">解决方案名称</span>
            <input value={editForm.name} onChange={(event) => setEditForm((prev) => (prev ? { ...prev, name: event.target.value } : prev))} placeholder="请输入解决方案名称" />
          </label>

          <label className="field-block full-span">
            <span className="field-label required">包含产品列表</span>
            <div className="opportunity-follow-picker-list">
              {productOptions.map((product) => (
                <label key={product.id} className="opportunity-follow-option">
                  <input
                    type="checkbox"
                    checked={editForm.productIds.includes(product.id)}
                    onChange={(event) => toggleProductSelection(product.id, event.target.checked)}
                  />
                  <div>
                    <strong>{product.moduleName}</strong>
                    <span>{`${product.id} | ${product.productLine} | ${product.formFactor}`}</span>
                  </div>
                </label>
              ))}
            </div>
          </label>

          <label className="field-block full-span">
            <span className="field-label required">解决方案描述</span>
            <textarea rows={4} value={editForm.description} onChange={(event) => setEditForm((prev) => (prev ? { ...prev, description: event.target.value } : prev))} placeholder="请输入解决方案描述" />
          </label>
        </div>
      </Dialog>
    </>
  )
}
