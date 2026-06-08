import { productRecords, readStoredProductRecords, type ProductRecord } from '@/data/productMatrix'

export interface SolutionChangeLog {
  id: string
  createdBy: string
  createdAt: string
  changedBy: string
  changedAt: string
  content: string
}

export interface ProductSolutionRecord {
  id: string
  name: string
  productIds: string[]
  remark: string
  description: string
  applicationScenario: string
  createdAt: string
  updatedAt: string
  changeLogs: SolutionChangeLog[]
}

const PRODUCT_SOLUTION_STORAGE_KEY = 'ai-marketing-product-solution-records'

const seededAt = '2026-06-03T09:00:00.000Z'

const productSolutions: ProductSolutionRecord[] = [
  {
    id: 'SOL-1001',
    name: '门店互动营销解决方案',
    productIds: ['PRD-1001', 'PRD-1004'],
    remark: '适合零售门店、经销商门店和展厅接待场景。',
    description: '组合互动展示终端与经营协同能力，覆盖门店接待、商品讲解、内容联动和渠道经营看板。',
    applicationScenario: '门店导购、活动促销、展厅讲解、经销商协同经营。',
    createdAt: seededAt,
    updatedAt: seededAt,
    changeLogs: [{
      id: 'solution-log-1001',
      createdBy: '系统初始化',
      createdAt: seededAt,
      changedBy: '系统初始化',
      changedAt: seededAt,
      content: '初始化解决方案',
    }],
  },
  {
    id: 'SOL-1002',
    name: '智能核验与会员触达解决方案',
    productIds: ['PRD-1002', 'PRD-1004'],
    remark: '偏向会员核验、身份识别和触达运营。',
    description: '结合身份核验终端与经营协同能力，支撑会员到店识别、权益触发、内容触达和经营联动。',
    applicationScenario: '会员识别、门店核销、活动签到、客户分层触达。',
    createdAt: seededAt,
    updatedAt: seededAt,
    changeLogs: [{
      id: 'solution-log-1002',
      createdBy: '系统初始化',
      createdAt: seededAt,
      changedBy: '系统初始化',
      changedAt: seededAt,
      content: '初始化解决方案',
    }],
  },
  {
    id: 'SOL-1003',
    name: '设备运维监控解决方案',
    productIds: ['PRD-1003'],
    remark: '适合存量设备监控和运维协同场景。',
    description: '以设备管理平台为核心，支撑运行监控、告警汇总、运维诊断和 Copilot 辅助处理。',
    applicationScenario: '设备监控、运维协同、远程巡检、告警处置。',
    createdAt: seededAt,
    updatedAt: seededAt,
    changeLogs: [{
      id: 'solution-log-1003',
      createdBy: '系统初始化',
      createdAt: seededAt,
      changedBy: '系统初始化',
      changedAt: seededAt,
      content: '初始化解决方案',
    }],
  },
]

export function readStoredProductSolutions() {
  try {
    const raw = localStorage.getItem(PRODUCT_SOLUTION_STORAGE_KEY)
    if (!raw) {
      persistProductSolutions(productSolutions)
      return productSolutions
    }

    const parsed = JSON.parse(raw) as Array<ProductSolutionRecord & { changeLogs?: SolutionChangeLog[] }>
    return parsed.map((item) => ({
      ...item,
      changeLogs: item.changeLogs && item.changeLogs.length > 0
        ? item.changeLogs
        : [{
          id: `solution-log-${item.id}`,
          createdBy: '系统初始化',
          createdAt: item.createdAt,
          changedBy: '系统初始化',
          changedAt: item.updatedAt || item.createdAt,
          content: '初始化解决方案',
        }],
    }))
  } catch {
    return productSolutions
  }
}

export function persistProductSolutions(records: ProductSolutionRecord[]) {
  localStorage.setItem(PRODUCT_SOLUTION_STORAGE_KEY, JSON.stringify(records))
}

export function getSolutionProducts(solution: ProductSolutionRecord, products: ProductRecord[] = readStoredProductRecords()) {
  const productMap = new Map(products.map((item) => [item.id, item]))
  return solution.productIds.map((id) => productMap.get(id)).filter(Boolean) as ProductRecord[]
}

export function getSolutionProductSummary(solution: ProductSolutionRecord, products: ProductRecord[] = readStoredProductRecords()) {
  const names = getSolutionProducts(solution, products).map((item) => item.moduleName)
  return names.length > 0 ? names.join(' / ') : '未关联产品'
}

export function buildSolutionFromProducts(products: ProductRecord[]) {
  const productIds = products.map((item) => item.id)
  const name = products.length > 1 ? `${products[0].productLine}组合解决方案` : `${products[0]?.moduleName || '默认'}解决方案`
  return {
    name,
    productIds,
    remark: '',
    description: products.map((item) => item.description).filter(Boolean).join('；'),
    applicationScenario: products.map((item) => item.scenarioCoverage).filter(Boolean).join('；'),
  }
}

export function getAllProductOptions() {
  return readStoredProductRecords().sort((left, right) => left.id.localeCompare(right.id))
}

export function getSeedProductSolutions() {
  return productSolutions
}

export function getSeedProductRecords() {
  return productRecords
}
