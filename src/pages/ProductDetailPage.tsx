import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { PRODUCT_MATRIX_ROUTE } from '@/constants/routes'
import { persistProductRecords, readStoredProductRecords, type ProductRecord } from '@/data/productMatrix'
import { useAppStore } from '@/store/useAppStore'
import { defaultUsers } from '@/utils/mock'

interface ProductEditFormState {
  moduleName: string
  productLine: string
  formFactor: string
  maturity: string
  productOwner: string
  scenarioCoverage: string
}

type ProductDetailSectionTab = 'basic' | 'change'

const PRODUCT_MATURITY_OPTIONS = ['Beta', '不对外', '开放中'] as const

function createEditForm(product: ProductRecord): ProductEditFormState {
  const storedProductOwner = product.basicInfo.find((item) => item.label === '产品负责人')?.value || product.versions[0]?.owner || ''
  return {
    moduleName: product.moduleName,
    productLine: product.productLine,
    formFactor: product.formFactor,
    maturity: product.maturity,
    productOwner: storedProductOwner,
    scenarioCoverage: product.scenarioCoverage,
  }
}

export default function ProductDetailPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const pushToast = useAppStore((state) => state.pushToast)
  const sourceProduct = useMemo(() => readStoredProductRecords().find((item) => item.id === productId) ?? null, [productId])
  const [product, setProduct] = useState<ProductRecord | null>(sourceProduct)
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState<ProductEditFormState | null>(sourceProduct ? createEditForm(sourceProduct) : null)
  const [activeSectionTab, setActiveSectionTab] = useState<ProductDetailSectionTab>('basic')

  useEffect(() => {
    setProduct(sourceProduct)
    setEditForm(sourceProduct ? createEditForm(sourceProduct) : null)
  }, [sourceProduct])

  useEffect(() => {
    document.title = product ? `${product.moduleName} - 产品详情` : '产品详情 - AI营销管理平台'
  }, [product])

  const productOwnerOptions = useMemo(() => Array.from(new Set([
    ...defaultUsers.map((item) => item.name),
    currentUser?.name || '',
    sourceProduct?.versions[0]?.owner || '',
  ].filter(Boolean))), [currentUser?.name, sourceProduct?.versions])

  if (!product || !editForm) {
    return (
      <section className="table-card detail-card">
        <div className="table-card-header">
          <div className="title-row">
            <h2>产品详情</h2>
          </div>
        </div>
        <div className="detail-empty">
          <strong>未找到对应产品</strong>
          <button type="button" className="primary-btn" onClick={() => navigate(PRODUCT_MATRIX_ROUTE)}>返回产品列表</button>
        </div>
      </section>
    )
  }

  const handleSaveEdit = () => {
    const nextProductOwner = editForm.productOwner
    const currentProductOwner = product.basicInfo.find((item) => item.label === '产品负责人')?.value || product.versions[0]?.owner || ''
    const changedFields: string[] = []

    if (product.productLine !== editForm.productLine.trim()) changedFields.push('产品线')
    if (product.moduleName !== editForm.moduleName.trim()) changedFields.push('模块名')
    if (product.formFactor !== editForm.formFactor.trim()) changedFields.push('产品形态')
    if (product.maturity !== editForm.maturity) changedFields.push('成熟度')
    if ((product.scenarioCoverage || '') !== editForm.scenarioCoverage.trim()) changedFields.push('覆盖场景')
    if (currentProductOwner !== nextProductOwner) changedFields.push('产品负责人')

    if (changedFields.length === 0) {
      pushToast('warning', '当前没有可保存的变更。')
      return
    }

    const changedAt = new Date().toISOString().slice(0, 10)
    const changedBy = currentUser?.name || nextProductOwner || '当前用户'
    const nextBasicInfo = product.basicInfo.some((item) => item.label === '产品负责人')
      ? product.basicInfo.map((item) => (
        item.label === '产品负责人' ? { ...item, value: nextProductOwner } : item
      ))
      : [...product.basicInfo, { label: '产品负责人', value: nextProductOwner }]

    const nextProduct: ProductRecord = {
      ...product,
      moduleName: editForm.moduleName.trim(),
      productLine: editForm.productLine.trim(),
      formFactor: editForm.formFactor.trim(),
      maturity: editForm.maturity,
      scenarioCoverage: editForm.scenarioCoverage.trim(),
      basicInfo: nextBasicInfo.map((item) => {
        if (item.label === '产品系列') return { ...item, value: editForm.productLine.trim() }
        if (item.label === '上市状态' || item.label === '成熟度') return { ...item, value: editForm.maturity }
        return item
      }),
      versions: [
        {
          id: `change-${Date.now()}`,
          version: `记录-${product.versions.length + 1}`,
          date: changedAt,
          owner: changedBy,
          summary: `更新${changedFields.join('、')}`,
        },
        ...product.versions,
      ],
    }

    const allProducts = readStoredProductRecords()
    persistProductRecords(allProducts.map((item) => item.id === nextProduct.id ? nextProduct : item))
    setProduct(nextProduct)
    setEditForm(createEditForm(nextProduct))
    setEditOpen(false)
    pushToast('success', '产品信息已更新。')
  }

  const productOwner = product.basicInfo.find((item) => item.label === '产品负责人')?.value || product.versions[0]?.owner || '未填写'
  const formInvalid = !editForm.productLine.trim()
    || !editForm.moduleName.trim()
    || !editForm.formFactor.trim()
    || !editForm.maturity
    || !editForm.productOwner
    || !editForm.scenarioCoverage.trim()
  const basicInfoItems: Array<{ label: string, value: string, full?: boolean }> = [
    { label: '产品线', value: product.productLine },
    { label: '模块名', value: product.moduleName },
    { label: '产品形态', value: product.formFactor },
    { label: '成熟度', value: product.maturity },
    { label: '覆盖场景', value: product.scenarioCoverage || '未填写', full: true },
    { label: '产品负责人', value: productOwner },
  ]
  const createdVersion = product.versions[product.versions.length - 1]
  const changeRecords = product.versions.map((item) => ({
    id: item.id,
    createdBy: createdVersion?.owner || '未填写',
    createdAt: createdVersion?.date || '未填写',
    changedBy: item.owner || '未填写',
    changedAt: item.date || '未填写',
    content: item.summary || '未填写',
  }))

  return (
    <>
      <div className="product-detail-page">
        <section className="product-detail-hero">
          <div className="product-detail-main">
            <div className="product-detail-id">产品ID：{product.id}</div>
            <div className="product-detail-title-row">
              <h1>{product.moduleName}</h1>
            </div>
          </div>

          <div className="product-detail-actions">
            <button type="button" className="primary-btn" onClick={() => setEditOpen(true)}>
              <Pencil size={16} />
              <span>编辑产品</span>
            </button>
            <button type="button" className="secondary-btn" onClick={() => navigate(PRODUCT_MATRIX_ROUTE)}>
              <ArrowLeft size={16} />
              <span>返回列表</span>
            </button>
          </div>
        </section>

        <div className="product-detail-grid product-detail-grid-basic">
          <div className="product-detail-stack">
            <section className="table-card product-detail-card">
              <div className="table-card-header">
                <div className="detail-card-actions">
                  <button
                    type="button"
                    className={`detail-tab ${activeSectionTab === 'basic' ? 'is-active' : ''}`}
                    onClick={() => setActiveSectionTab('basic')}
                  >基本信息</button>
                  <button
                    type="button"
                    className={`detail-tab ${activeSectionTab === 'change' ? 'is-active' : ''}`}
                    onClick={() => setActiveSectionTab('change')}
                  >变更记录</button>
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
                  {changeRecords.map((item) => (
                    <article key={item.id} className="product-change-item">
                      <div className="product-change-grid">
                        <div className="product-change-field">
                          <span>创建人</span>
                          <strong>{item.createdBy}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>创建时间</span>
                          <strong>{item.createdAt}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>变更人</span>
                          <strong>{item.changedBy}</strong>
                        </div>
                        <div className="product-change-field">
                          <span>变更时间</span>
                          <strong>{item.changedAt}</strong>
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
          </div>
        </div>

      </div>

      <Dialog
        open={editOpen}
        title="编辑产品信息"
        onClose={() => setEditOpen(false)}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => setEditOpen(false)}>取消</button>
            <button type="button" className="primary-btn" onClick={handleSaveEdit} disabled={formInvalid}>保存修改</button>
          </>
        )}
      >
        <div className="product-form-grid">
          <label className="field-block">
            <span>产品线</span>
            <input value={editForm.productLine} onChange={(event) => setEditForm((prev) => prev ? { ...prev, productLine: event.target.value } : prev)} placeholder="请输入产品线" />
          </label>

          <label className="field-block">
            <span>模块名</span>
            <input value={editForm.moduleName} onChange={(event) => setEditForm((prev) => prev ? { ...prev, moduleName: event.target.value } : prev)} placeholder="请输入模块名" />
          </label>

          <label className="field-block">
            <span>产品形态</span>
            <input value={editForm.formFactor} onChange={(event) => setEditForm((prev) => prev ? { ...prev, formFactor: event.target.value } : prev)} placeholder="请输入产品形态" />
          </label>

          <div className="field-block full-span">
            <span>成熟度</span>
            <div className="product-radio-group">
              {PRODUCT_MATURITY_OPTIONS.map((option) => (
                <label key={option} className={`product-radio-card ${editForm.maturity === option ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="edit-product-maturity"
                    value={option}
                    checked={editForm.maturity === option}
                    onChange={(event) => setEditForm((prev) => prev ? { ...prev, maturity: event.target.value } : prev)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="field-block">
            <span>产品负责人</span>
            <select value={editForm.productOwner} onChange={(event) => setEditForm((prev) => prev ? { ...prev, productOwner: event.target.value } : prev)}>
              <option value="">请选择产品负责人</option>
              {productOwnerOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="field-block full-span">
            <span>覆盖场景</span>
            <textarea rows={4} value={editForm.scenarioCoverage} onChange={(event) => setEditForm((prev) => prev ? { ...prev, scenarioCoverage: event.target.value } : prev)} placeholder="请输入覆盖场景说明" />
          </label>
        </div>
      </Dialog>
    </>
  )
}
