export interface ProductVersion {
  id: string
  version: string
  date: string
  owner: string
  summary: string
}

export interface ProductDocument {
  id: string
  name: string
  category: string
  updatedAt: string
}

export interface ProductRecord {
  id: string
  productLine: string
  moduleName: string
  formFactor: string
  maturity: string
  scenarioCoverage: string
  platform: string
  cpuModel: string
  memorySpec: string
  sku: string
  unitPrice: number
  description: string
  basicInfo: Array<{ label: string, value: string }>
  specParams: Array<{ label: string, value: string }>
  relatedDocs: ProductDocument[]
  versions: ProductVersion[]
}

const PRODUCT_MATRIX_STORAGE_KEY = 'ai-marketing-product-matrix-records'

export const PRODUCT_LINE_OPTIONS = ['AngleTalk', 'AngleToken', 'AngleWatch', 'AngleDealer'] as const
export const MODULE_NAME_OPTIONS = ['AngleTalk', 'AngleToken', 'AngleWatch', 'AngleDealer'] as const
export const FORM_FACTOR_OPTIONS = ['15.6"Display', 'H20(9300)', '设备管理平台+Copilot'] as const
export const MATURITY_OPTIONS = ['Beta', '不对外', '开发中'] as const
export const PLATFORM_OPTIONS = ['Linux', 'Windows', 'Android', 'OpenHarmony'] as const
export const CPU_MODEL_OPTIONS = ['RK3588', 'Intel N97', '瑞芯微 PX30', '海思 Hi3093'] as const

export const productRecords: ProductRecord[] = [
  {
    id: 'PRD-1001',
    productLine: 'AngleTalk',
    moduleName: 'AngleTalk',
    formFactor: '15.6"Display',
    maturity: 'Beta',
    scenarioCoverage: '面向门店接待与业务讲解场景，支持互动讲解、内容播控和基础销售辅助能力。',
    platform: 'Linux',
    cpuModel: 'RK3588',
    memorySpec: '16GB LPDDR4X / 128GB eMMC',
    sku: 'AGTALK-RK3588-16G-128G',
    unitPrice: 3299,
    description: '面向门店互动与内容讲解场景的智能展示终端，支持本地播控、内容推荐与销售辅助。',
    basicInfo: [
      { label: '产品系列', value: 'AngleTalk' },
      { label: '成熟度', value: 'Beta' },
      { label: '交付模式', value: '整机交付' },
      { label: '认证情况', value: 'CCC / CE' },
    ],
    specParams: [
      { label: 'CPU', value: 'RK3588 八核' },
      { label: 'NPU', value: '6 TOPS' },
      { label: '网络', value: '2 x 千兆网口 / Wi-Fi 6' },
      { label: '扩展接口', value: 'HDMI 2.1 / USB 3.0 / RS485' },
    ],
    relatedDocs: [
      { id: 'doc-1', name: '产品规格书.pdf', category: '规格文档', updatedAt: '2026-05-12' },
      { id: 'doc-2', name: '安装部署手册.docx', category: '实施文档', updatedAt: '2026-05-18' },
    ],
    versions: [
      { id: 'ver-1', version: 'v1.2', date: '2026-05-20', owner: '王琪', summary: '补充双网口配置与内存规格说明。' },
      { id: 'ver-2', version: 'v1.1', date: '2026-04-08', owner: '陈放', summary: '更新默认镜像版本与交付清单。' },
    ],
  },
  {
    id: 'PRD-1002',
    productLine: 'AngleToken',
    moduleName: 'AngleToken',
    formFactor: 'H20(9300)',
    maturity: '不对外',
    scenarioCoverage: '面向身份识别与令牌交互场景，支持门店核验、员工认证与轻量会员触达。',
    platform: 'Android',
    cpuModel: '瑞芯微 PX30',
    memorySpec: '8GB RAM / 256GB ROM',
    sku: 'AGTOKEN-PX30-8G-256G',
    unitPrice: 2199,
    description: '面向核验与触达场景的智能终端模块，支持身份校验、内容触发与基础数据采集。',
    basicInfo: [
      { label: '产品系列', value: 'AngleToken' },
      { label: '成熟度', value: '不对外' },
      { label: '交付模式', value: '终端交付' },
      { label: '认证情况', value: 'SRRC / RoHS' },
    ],
    specParams: [
      { label: '屏幕尺寸', value: '10.1 英寸' },
      { label: '分辨率', value: '1920 x 1200' },
      { label: '摄像头', value: '前置 8MP / 后置 13MP' },
      { label: '续航', value: '8000mAh / 10 小时' },
    ],
    relatedDocs: [
      { id: 'doc-3', name: '终端外观图.ai', category: '设计文档', updatedAt: '2026-04-22' },
      { id: 'doc-4', name: '版本发布说明.md', category: '版本文档', updatedAt: '2026-05-03' },
    ],
    versions: [
      { id: 'ver-3', version: 'v0.9', date: '2026-05-01', owner: '李薇', summary: '增加巡检模式与扫码能力。' },
    ],
  },
  {
    id: 'PRD-1003',
    productLine: 'AngleWatch',
    moduleName: 'AngleWatch',
    formFactor: '设备管理平台+Copilot',
    maturity: '开发中',
    scenarioCoverage: '面向设备监控与运维协同场景，支持运行状态跟踪、告警汇总和运维 Copilot 辅助。',
    platform: 'Windows',
    cpuModel: 'Intel N97',
    memorySpec: '32GB DDR5 / 512GB SSD',
    sku: 'AGWATCH-N97-32G-512G',
    unitPrice: 4599,
    description: '面向设备监控和运维辅助的管理平台，支持告警归集、运行态势展示和 Copilot 协同处理。',
    basicInfo: [
      { label: '产品系列', value: 'AngleWatch' },
      { label: '成熟度', value: '开发中' },
      { label: '交付模式', value: '模块交付' },
      { label: '认证情况', value: 'EMC 测试中' },
    ],
    specParams: [
      { label: '工作温度', value: '-20°C ~ 60°C' },
      { label: '协议支持', value: 'Modbus / OPC UA / MQTT' },
      { label: '输入输出', value: '8 路 DI / 4 路 DO' },
      { label: '安装方式', value: '35mm 导轨' },
    ],
    relatedDocs: [
      { id: 'doc-5', name: '接口说明书.pdf', category: '接口文档', updatedAt: '2026-03-28' },
    ],
    versions: [
      { id: 'ver-4', version: 'v0.6', date: '2026-04-15', owner: '赵楠', summary: '完善导轨式安装参数与协议说明。' },
    ],
  },
  {
    id: 'PRD-1004',
    productLine: 'AngleDealer',
    moduleName: 'AngleDealer',
    formFactor: '15.6"Display',
    maturity: 'Beta',
    scenarioCoverage: '面向经销商协同与门店经营场景，支持商品展示、经营看板和渠道协同信息触达。',
    platform: 'OpenHarmony',
    cpuModel: '海思 Hi3093',
    memorySpec: '12GB RAM / 64GB Flash',
    sku: 'AGDEALER-HI3093-12G-64G',
    unitPrice: 3899,
    description: '面向渠道终端和经营分析场景的展示产品，支持经营看板、内容联动与协同触达。',
    basicInfo: [
      { label: '产品系列', value: 'AngleDealer' },
      { label: '成熟度', value: 'Beta' },
      { label: '交付模式', value: '模组交付' },
      { label: '认证情况', value: 'CE / FCC' },
    ],
    specParams: [
      { label: '视频能力', value: '4 路 1080P' },
      { label: '功耗', value: '18W 峰值' },
      { label: '接口', value: 'MIPI CSI / USB-C / GPIO' },
      { label: '防护等级', value: 'IP40' },
    ],
    relatedDocs: [
      { id: 'doc-6', name: 'SDK 接入指南.pdf', category: '开发文档', updatedAt: '2026-05-08' },
      { id: 'doc-7', name: '场景案例集.pptx', category: '销售文档', updatedAt: '2026-05-25' },
    ],
    versions: [
      { id: 'ver-5', version: 'v2.0', date: '2026-05-26', owner: '孙敏', summary: '新增 OpenHarmony 适配与低功耗说明。' },
      { id: 'ver-6', version: 'v1.8', date: '2026-02-18', owner: '孙敏', summary: '补齐安防识别场景参数。' },
    ],
  },
]

export function readStoredProductRecords() {
  try {
    const raw = localStorage.getItem(PRODUCT_MATRIX_STORAGE_KEY)
    if (!raw) {
      persistProductRecords(productRecords)
      return productRecords
    }

    const parsed = JSON.parse(raw) as ProductRecord[]
    return parsed
  } catch {
    return productRecords
  }
}

export function persistProductRecords(records: ProductRecord[]) {
  localStorage.setItem(PRODUCT_MATRIX_STORAGE_KEY, JSON.stringify(records))
}
