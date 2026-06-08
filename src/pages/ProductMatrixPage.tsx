import { useEffect, useMemo, useState } from 'react'
import { Download, MoreVertical, Plus, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '@/components/common/Dialog'
import { getProductDetailRoute } from '@/constants/routes'
import {
  persistProductRecords,
  readStoredProductRecords,
  type ProductRecord,
} from '@/data/productMatrix'
import { useAppStore } from '@/store/useAppStore'
import { defaultUsers } from '@/utils/mock'

const PRODUCT_MATURITY_OPTIONS = ['Beta', '不对外', '开放中'] as const

interface ProductFormState {
  productLine: string
  moduleName: string
  formFactor: string
  maturity: string
  productOwner: string
  scenarioCoverage: string
  platform: string
  cpuModel: string
  memorySpec: string
  sku: string
  unitPrice: string
  description: string
}

const emptyProductForm: ProductFormState = {
  productLine: '',
  moduleName: '',
  formFactor: '',
  maturity: '',
  productOwner: '',
  scenarioCoverage: '',
  platform: '',
  cpuModel: '',
  memorySpec: '',
  sku: '',
  unitPrice: '',
  description: '',
}

function createProductRecord(form: ProductFormState, currentCount: number): ProductRecord {
  const nextId = `PRD-${String(2001 + currentCount).padStart(4, '0')}`
  const defaultPlatform = '未填写'
  const defaultCpuModel = '未填写'
  const defaultMemorySpec = '未填写'
  const defaultSku = `${nextId}-SKU`
  const defaultDescription = '待补充'

  return {
    id: nextId,
    productLine: form.productLine,
    moduleName: form.moduleName,
    formFactor: form.formFactor,
    maturity: form.maturity,
    scenarioCoverage: form.scenarioCoverage.trim(),
    platform: defaultPlatform,
    cpuModel: defaultCpuModel,
    memorySpec: defaultMemorySpec,
    sku: defaultSku,
    unitPrice: 0,
    description: defaultDescription,
    basicInfo: [
      { label: '产品系列', value: form.productLine },
      { label: '上市状态', value: form.maturity },
      { label: '交付模式', value: '产品入库' },
      { label: '认证情况', value: '待补充' },
    ],
    specParams: [
      { label: '平台', value: defaultPlatform },
      { label: 'CPU 型号', value: defaultCpuModel },
      { label: '内存规格', value: defaultMemorySpec },
      { label: '整机料号', value: defaultSku },
    ],
    relatedDocs: [],
    versions: [
      {
        id: `${nextId}-v1`,
        version: 'v1.0',
        date: new Date().toISOString().slice(0, 10),
        owner: form.productOwner,
        summary: '产品初始建档。',
      },
    ],
  }
}

export default function ProductMatrixPage() {
  const navigate = useNavigate()
  const currentUser = useAppStore((state) => state.currentUser)
  const pushToast = useAppStore((state) => state.pushToast)
  const [products, setProducts] = useState<ProductRecord[]>(() => readStoredProductRecords())
  const [keyword, setKeyword] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [actionMenuOpen, setActionMenuOpen] = useState(false)
  const [formState, setFormState] = useState<ProductFormState>(emptyProductForm)

  useEffect(() => {
    document.title = '产品矩阵 - AI营销管理平台'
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

  const filteredProducts = useMemo(() => products.filter((item) => {
    const normalizedKeyword = keyword.trim().toLowerCase()
    if (!normalizedKeyword) {
      return true
    }

    return [
      item.id,
      item.productLine,
      item.moduleName,
      item.formFactor,
      item.maturity,
      item.scenarioCoverage,
      item.platform,
      item.cpuModel,
      item.memorySpec,
      item.sku,
      item.description,
    ].some((field) => field.toLowerCase().includes(normalizedKeyword))
  }), [keyword, products])
  const productOwnerOptions = useMemo(() => Array.from(new Set([
    ...defaultUsers.map((item) => item.name),
    currentUser?.name || '',
  ].filter(Boolean))), [currentUser?.name])

  const allSelected = filteredProducts.length > 0 && filteredProducts.every((item) => selectedIds.includes(item.id))
  const formInvalid = !formState.productLine.trim()
    || !formState.moduleName.trim()
    || !formState.formFactor.trim()
    || !formState.maturity
    || !formState.productOwner
    || !formState.scenarioCoverage.trim()

  const handleReset = () => {
    setKeyword('')
    setSelectedIds([])
  }

  const handleCheckAll = (checked: boolean) => {
    setSelectedIds(checked ? filteredProducts.map((item) => item.id) : [])
  }

  const handleCheckItem = (productId: string, checked: boolean) => {
    setSelectedIds((prev) => checked ? [...new Set([...prev, productId])] : prev.filter((item) => item !== productId))
  }

  const handleExport = () => {
    const rows = (selectedIds.length > 0 ? filteredProducts.filter((item) => selectedIds.includes(item.id)) : filteredProducts)
    if (rows.length === 0) {
      pushToast('warning', '当前没有可导出的产品数据。')
      return
    }

    const csv = [
      ['产品ID', '产品线', '模块名', '形态', '成熟度', '覆盖场景', '平台', 'CPU 型号', '内存规格', '整机料号', '单价', '产品描述'].join(','),
      ...rows.map((item) => [
        item.id,
        item.productLine,
        item.moduleName,
        item.formFactor,
        item.maturity,
        `"${item.scenarioCoverage.split('"').join('""')}"`,
        item.platform,
        item.cpuModel,
        item.memorySpec,
        item.sku,
        item.unitPrice,
        `"${item.description.split('"').join('""')}"`,
      ].join(',')),
    ].join('\n')

    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `产品列表_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
    pushToast('success', `已导出 ${rows.length} 条产品数据。`)
  }

  const handleCreateProduct = () => {
    if (formInvalid) {
      pushToast('warning', '请先填写完整的产品核心信息。')
      return
    }

    const nextRecord = createProductRecord(formState, products.length)
    setProducts((prev) => {
      const nextProducts = [nextRecord, ...prev]
      persistProductRecords(nextProducts)
      return nextProducts
    })
    setCreateDialogOpen(false)
    setFormState(emptyProductForm)
    pushToast('success', `已新增产品 ${nextRecord.moduleName}。`)
  }

  return (
    <>
      <div className="lead-page product-matrix-page">
        <section className="table-card">
          <div className="table-card-header public-lead-table-header">
            <div className="title-row public-lead-title-row">
              <div className="public-lead-title-main">
                <h2>产品列表</h2>
                <span className="count-tag">共 {filteredProducts.length} 条</span>
              </div>
              <div className="toolbar-actions toolbar-actions-right public-lead-header-actions">
                <button type="button" className="primary-btn toolbar-solid-btn" onClick={() => setCreateDialogOpen(true)}>
                  <Plus size={16} />
                  <span>新增产品</span>
                </button>
                <div className="public-lead-menu">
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
                      <button type="button" className="dropdown-link" onClick={handleExport}>
                        <Download size={16} />
                        <span>导出当前筛选结果</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="toolbar-filters public-lead-filters-inline product-filter-grid">
              <label className="search-box product-filter-field search-box-field">
                <span>关键词搜索</span>
                <div className="search-box-input-wrap">
                  <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="搜索产品 ID/产品线/模块名/平台/CPU/料号" />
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
                  <th>产品ID</th>
                  <th>产品线</th>
                  <th>模块名</th>
                  <th>形态</th>
                  <th>成熟度</th>
                  <th>覆盖场景</th>
                  <th className="actions-col">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={8}>
                      <div className="table-empty">
                        <strong>暂无符合条件的产品数据</strong>
                      </div>
                    </td>
                  </tr>
                )}

                {filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td className="checkbox-col">
                      <input
                        className="table-checkbox"
                        type="checkbox"
                        checked={selectedIds.includes(product.id)}
                        onChange={(event) => handleCheckItem(product.id, event.target.checked)}
                      />
                    </td>
                    <td className="cell-strong">{product.id}</td>
                    <td>{product.productLine}</td>
                    <td>{product.moduleName}</td>
                    <td>{product.formFactor}</td>
                    <td>{product.maturity}</td>
                    <td className="scenario-cell scenario-text-cell">{product.scenarioCoverage}</td>
                    <td className="actions-col">
                      <div className="product-actions">
                        <button type="button" className="table-link table-link-centered" onClick={() => navigate(getProductDetailRoute(product.id))}>详情</button>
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
        open={createDialogOpen}
        title="新增产品"
        onClose={() => {
          setCreateDialogOpen(false)
          setFormState(emptyProductForm)
        }}
        panelClassName="lead-dialog-panel"
        bodyClassName="lead-dialog-body"
        footer={(
          <>
            <button type="button" className="secondary-btn" onClick={() => {
              setCreateDialogOpen(false)
              setFormState(emptyProductForm)
            }}
            >
              取消
            </button>
            <button type="button" className="primary-btn" onClick={handleCreateProduct} disabled={formInvalid}>保存产品</button>
          </>
        )}
      >
        <div className="product-form-grid">
          <label className="field-block">
            <span>产品线</span>
            <input value={formState.productLine} onChange={(event) => setFormState((prev) => ({ ...prev, productLine: event.target.value }))} placeholder="请输入产品线" />
          </label>

          <label className="field-block">
            <span>模块名</span>
            <input value={formState.moduleName} onChange={(event) => setFormState((prev) => ({ ...prev, moduleName: event.target.value }))} placeholder="请输入模块名" />
          </label>

          <label className="field-block">
            <span>产品形态</span>
            <input value={formState.formFactor} onChange={(event) => setFormState((prev) => ({ ...prev, formFactor: event.target.value }))} placeholder="请输入产品形态" />
          </label>

          <div className="field-block full-span">
            <span>成熟度</span>
            <div className="product-radio-group">
              {PRODUCT_MATURITY_OPTIONS.map((option) => (
                <label key={option} className={`product-radio-card ${formState.maturity === option ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="product-maturity"
                    value={option}
                    checked={formState.maturity === option}
                    onChange={(event) => setFormState((prev) => ({ ...prev, maturity: event.target.value }))}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="field-block">
            <span>产品负责人</span>
            <select value={formState.productOwner} onChange={(event) => setFormState((prev) => ({ ...prev, productOwner: event.target.value }))}>
              <option value="">请选择产品负责人</option>
              {productOwnerOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>

          <label className="field-block full-span">
            <span>覆盖场景</span>
            <textarea rows={4} value={formState.scenarioCoverage} onChange={(event) => setFormState((prev) => ({ ...prev, scenarioCoverage: event.target.value }))} placeholder="请输入覆盖场景说明" />
          </label>
        </div>
      </Dialog>
    </>
  )
}
