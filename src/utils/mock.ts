import type {
  CompanyResearchReport,
  CurrentUser,
  FollowRecord,
  LeadItem,
  LeadNurtureDailyReport,
  TargetedLeadFetchParams,
  TargetedLeadFetchResultItem,
  UserRole,
} from '@/types/app'
import { SERVER_NOW } from '@/utils/date'
import { createImportedWecomLeads } from '@/utils/wecomImport'

export const defaultUsers: CurrentUser[] = [
  { name: '陈顾问', role: '销售顾问' },
  { name: '李主管', role: '销售主管' },
  { name: '王管理员', role: '超级管理员' },
]

const surnames = ['张', '李', '王', '赵', '陈', '刘', '周', '吴', '孙', '高', '胡', '杨', '林', '朱']
const names = ['一鸣', '书航', '思远', '知行', '若溪', '嘉树', '明哲', '沐阳', '星河', '可心', '语晨', '浩宇']
const owners = ['陈顾问', '李主管', '王经理', '赵跟进']
const companies = ['星火科技', '云帆零售', '万象连锁', '智云商贸', '启航智能', '新域电子']
const closedFlags = [false, false, false, false, true]
const productTypes = ['AngelBox', 'AngelGlass', 'AngelDisplay', 'AngelTablet', 'AngelPhone']
const channels = ['展会获客', '官网留资', '渠道转介绍', '企微私域', '销售自拓']
const platforms = ['抖音', '视频号', '小红书', '百度', '线下活动']
const accounts = ['孙勤佳IP获客', '产品测评号', '品牌直播间', '老客户转介绍', '企业官网']
const industries = ['零售商超', '餐饮连锁', '服饰鞋帽', '医药健康', '3C数码']
const dataSources = ['人工录入', '企微会话', '官网表单', '活动导入']
const operatingStatuses = ['存续', '在业', '正常经营']
const companySizes = ['50-99人', '100-199人', '200-499人', '500人以上']
const targetRegions = ['华东', '华南', '华北', '华中', '西南']
const targetCompanyPrefixes = ['智链', '云拓', '星航', '海川', '远望', '明曜', '数策', '峰联']
const targetCompanySuffixes = ['科技', '商业', '供应链', '智能', '数字', '信息', '网络', '商贸']
const targetDemandTags = ['门店提效', '私域增长', '渠道拓客', '防损管理', '智能巡检', '投标拓展']

function daysAgo(dayOffset: number, hour: number, minute: number) {
  const date = new Date(SERVER_NOW)
  date.setDate(date.getDate() - dayOffset)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

function buildFollowRecords(seed: number, company: string, productType: string): FollowRecord[] {
  const contactName = `${company}张总`
  const salesName = owners[seed % owners.length]

  return Array.from({ length: 6 }, (_, index) => {
    const dayOffset = (seed % 3) + 1 + index
    const syncAt = daysAgo(dayOffset, 10, 20 + (index % 5) * 6)
    const chatAt = daysAgo(dayOffset, 9, 5 + (index % 4) * 7)
    const recordId = `record-${seed}-sync-${index + 1}`
    const rawEntries = [
      { id: `${recordId}-raw-1`, time: chatAt, speaker: contactName, speakerRole: 'customer' as const, content: `我们这边想看看 ${productType} 的落地效果，能发点案例吗？` },
      { id: `${recordId}-raw-2`, time: daysAgo(dayOffset, 9, 8 + (index % 4) * 7), speaker: salesName, speakerRole: 'internal' as const, content: '可以，我把同业态门店的落地案例和效果数据发您。' },
      { id: `${recordId}-raw-3`, time: daysAgo(dayOffset, 9, 12 + (index % 4) * 7), speaker: contactName, speakerRole: 'customer' as const, content: '报价大概什么区间？我们要先评估预算。' },
      { id: `${recordId}-raw-4`, time: daysAgo(dayOffset, 9, 15 + (index % 4) * 7), speaker: salesName, speakerRole: 'internal' as const, content: '我先按门店数量给您一个区间报价，细节再结合点位和网络环境确认。' },
      { id: `${recordId}-raw-5`, time: daysAgo(dayOffset, 9, 22 + (index % 4) * 7), speaker: contactName, speakerRole: 'customer' as const, content: '行，那我们这周先约个演示。' },
      { id: `${recordId}-raw-6`, time: daysAgo(dayOffset, 9, 26 + (index % 4) * 7), speaker: salesName, speakerRole: 'internal' as const, content: '好的，我同步两套演示方案供您选择，时间我发您确认。' },
    ]

    return {
      id: recordId,
      source: 'system',
      type: 'text_sync',
      title: '企微聊天记录同步',
      eventTime: syncAt,
      operator: '系统',
      summary: `系统同步到 ${company} 的最新企微会话进展，客户重点关注 ${productType} 的案例与报价区间。`,
      content: `系统同步到最新企微聊天记录（${rawEntries.length}条）。`,
      rawEntries,
      attachments: [],
      history: [
        { id: `${recordId}-history-1`, changedAt: syncAt, operator: '系统', description: `自动同步企微文本聊天记录 ${rawEntries.length} 条。` },
      ],
    }
  })
}

export function buildMockNurtureDailyReport(lead: LeadItem, generatedAt = new Date(SERVER_NOW).toISOString()): LeadNurtureDailyReport {
  const generatedDate = generatedAt.slice(0, 10)
  return {
    id: `nurture-${lead.id}-${generatedDate}`,
    date: generatedDate,
    generatedAt,
    summary: `今日围绕${lead.company || lead.name || '该线索'}输出了轻触达培养建议，维持客户对${lead.productType || '当前方案'}的关注度。`,
    content: `系统识别到该线索当前处于${lead.industry || '目标行业'}培育阶段，建议通过案例内容、行业观点和产品价值点持续建立信任。本日推荐聚焦“${lead.scenario || '业务场景梳理'}”，避免直接促单，优先增强客户对方案可行性的认可。`,
    actionSuggestion: `建议明日跟进时发送1条与${lead.industry || '行业'}相关的成功案例，并补充${lead.productType || '方案'}的落地收益数据。`,
  }
}

export function createMockLeads(count = 128): LeadItem[] {
  const seeded: LeadItem[] = [
    {
      id: 1,
      name: '张三丰',
      phone: '13800001111',
      wechatId: 'zhangsanfeng01',
      company: '星火科技',
      owner: '陈顾问',
      isClosed: false,
      createdAt: daysAgo(2, 14, 30),
      updatedAt: '2023-10-24T14:30:00+08:00',
      firstContactDate: '2023-10-22',
      productType: 'AngelBox',
      acquisitionChannel: '展会获客',
      trafficPlatform: '线下活动',
      acquisitionAccount: '华东安防展主账号',
      industry: '零售商超',
      scenario: '门店自助收银防损改造',
      remark: '已完成首次沟通，客户关注漏扫识别准确率。',
      rawChatProgress: '客户已发送现有收银台布局图，待安排演示。',
      dataSource: '人工录入',
      aiSuggestion: '客户当前更关注门店防损准确率，建议下次沟通优先展示真实落地案例与误报率数据。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 10, 42),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(1, '星火科技', 'AngelBox'),
    },
    {
      id: 2,
      name: '李四光',
      phone: '13911112222',
      wechatId: 'lisiguang02',
      company: '云帆零售',
      owner: '陈顾问',
      isClosed: false,
      createdAt: daysAgo(4, 9, 15),
      updatedAt: '2023-10-10T09:15:00+08:00',
      firstContactDate: '2023-10-08',
      productType: 'AngelDisplay',
      acquisitionChannel: '官网留资',
      trafficPlatform: '百度',
      acquisitionAccount: '品牌官网SEM账号',
      industry: '餐饮连锁',
      scenario: '连锁餐厅称重防作弊场景',
      remark: '等待进一步确认门店数量。',
      rawChatProgress: '官网表单自动同步，销售待电话回访。',
      dataSource: '官网表单',
      aiSuggestion: '建议先确认门店数量和收银设备数量，再输出分阶段报价，降低首次沟通门槛。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 9, 18),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(2, '云帆零售', 'AngelDisplay'),
    },
    {
      id: 3,
      name: '王五',
      phone: '13722223333',
      wechatId: 'wangwu03',
      company: '万象连锁',
      owner: '陈顾问',
      isClosed: true,
      createdAt: daysAgo(6, 16, 45),
      updatedAt: '2023-10-23T16:45:00+08:00',
      firstContactDate: '2023-10-19',
      productType: 'AngelGlass',
      acquisitionChannel: '企微私域',
      trafficPlatform: '视频号',
      acquisitionAccount: '孙勤佳IP获客',
      industry: '服饰鞋帽',
      scenario: '门店陈列防损识别',
      remark: '预算不足，短期内暂停推进。',
      rawChatProgress: '客户反馈当前采购周期未开启。',
      dataSource: '企微会话',
      aiSuggestion: '客户对价格较敏感，建议后续以轻量化部署方案和分阶段投入作为重新激活切入点。',
      closeReason: '客户预算不足，暂无采购意向。建议进入公海池进行长线培育。',
      closedAt: '2023-10-24T09:15:00+08:00',
      lastSyncedAt: daysAgo(0, 8, 56),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(3, '万象连锁', 'AngelGlass'),
    },
    {
      id: 1001,
      name: '周启明',
      phone: '13666660001',
      wechatId: 'zhouqiming1001',
      company: '启航智能',
      owner: '陈顾问',
      customerOwnerName: '陈顾问',
      customerBelongStatus: 'assigned',
      customerPendingApplicantName: '',
      isClosed: false,
      createdAt: daysAgo(9, 11, 20),
      updatedAt: daysAgo(1, 15, 35),
      firstContactDate: '2026-05-10',
      productType: 'AngelDisplay',
      acquisitionChannel: '渠道转介绍',
      trafficPlatform: '线下活动',
      acquisitionAccount: '华东渠道伙伴',
      industry: '医药健康',
      scenario: '连锁门店数字导诊与陈列互动升级',
      remark: '客户已确认首批 12 家门店试点，预计本月推进签约。',
      rawChatProgress: '已完成二轮方案演示，客户正在内部走预算审批。',
      dataSource: '活动导入',
      aiSuggestion: '建议优先锁定试点门店清单，并补充交付周期与验收节点说明。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 10, 18),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(1001, '启航智能', 'AngelDisplay'),
    },
    {
      id: 1002,
      name: '林若溪',
      phone: '13666660002',
      wechatId: 'linruoxi1002',
      company: '新域电子',
      owner: '陈顾问',
      customerOwnerName: '陈顾问',
      customerBelongStatus: 'assigned',
      customerPendingApplicantName: '',
      isClosed: false,
      createdAt: daysAgo(13, 9, 40),
      updatedAt: daysAgo(2, 14, 10),
      firstContactDate: '2026-04-28',
      productType: 'AngelTablet',
      acquisitionChannel: '官网留资',
      trafficPlatform: '百度',
      acquisitionAccount: '品牌官网SEM账号',
      industry: '3C数码',
      scenario: '生产园区访客接待与展厅智能讲解',
      remark: '已确认一期 30 台设备需求，关注软硬件联调能力。',
      rawChatProgress: '客户已提供场地图纸和网络环境信息。',
      dataSource: '官网表单',
      aiSuggestion: '建议下次沟通重点确认设备安装点位和系统集成接口。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 9, 52),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(1002, '新域电子', 'AngelTablet'),
    },
    {
      id: 1003,
      name: '高知行',
      phone: '13666660003',
      wechatId: 'gaozhixing1003',
      company: '云帆零售',
      owner: '陈顾问',
      customerOwnerName: '陈顾问',
      customerBelongStatus: 'assigned',
      customerPendingApplicantName: '',
      isClosed: false,
      createdAt: daysAgo(18, 13, 5),
      updatedAt: daysAgo(3, 16, 25),
      firstContactDate: '2026-04-14',
      productType: 'AngelPhone',
      acquisitionChannel: '企微私域',
      trafficPlatform: '视频号',
      acquisitionAccount: '品牌直播间',
      industry: '零售商超',
      scenario: '总部巡店质检与店员移动作业协同',
      remark: '客户希望在六月内完成首轮交付。',
      rawChatProgress: '正在与客户信息部确认接口联调方案。',
      dataSource: '企微会话',
      aiSuggestion: '建议提前输出项目排期和资源投入表，推动客户内部决策。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 11, 8),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(1003, '云帆零售', 'AngelPhone'),
    },
    {
      id: 1004,
      name: '胡嘉树',
      phone: '13666660004',
      wechatId: 'hujiashu1004',
      company: '智云商贸',
      owner: '陈顾问',
      customerOwnerName: '陈顾问',
      customerBelongStatus: 'assigned',
      customerPendingApplicantName: '',
      isClosed: false,
      createdAt: daysAgo(22, 10, 55),
      updatedAt: daysAgo(4, 17, 40),
      firstContactDate: '2026-03-26',
      productType: 'AngelBox',
      acquisitionChannel: '展会获客',
      trafficPlatform: '线下活动',
      acquisitionAccount: '西南智慧零售展',
      industry: '餐饮连锁',
      scenario: '前台收银防损和后厨运营看板联动',
      remark: '客户正同步确认多城市门店铺货节奏。',
      rawChatProgress: '客户认可产品方案，当前卡在门店上线时间协调。',
      dataSource: '人工录入',
      aiSuggestion: '建议补充分城市分批交付方案，降低客户决策压力。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 8, 36),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(1004, '智云商贸', 'AngelBox'),
    },
    {
      id: 2001,
      name: '许明哲',
      phone: '13580010001',
      wechatId: 'xumingzhe2001',
      company: '海川商业',
      owner: '',
      isClosed: false,
      createdAt: daysAgo(1, 10, 12),
      updatedAt: daysAgo(0, 9, 20),
      firstContactDate: '2026-06-01',
      productType: 'AngelDisplay',
      acquisitionChannel: '官网留资',
      trafficPlatform: '百度',
      acquisitionAccount: '品牌官网SEM账号',
      industry: '零售商超',
      scenario: '智慧门店导购屏与促销互动升级',
      remark: '客户填写了 18 家门店改造需求，待销售首轮联系。',
      rawChatProgress: '官网表单已同步门店数量和项目预算区间。',
      dataSource: '官网表单',
      aiSuggestion: '建议优先确认门店区域分布和上线优先级，便于后续拆分交付节奏。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 10, 5),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(2001, '海川商业', 'AngelDisplay'),
    },
    {
      id: 2002,
      name: '唐若溪',
      phone: '13580010002',
      wechatId: 'tangruoxi2002',
      company: '明曜智能',
      owner: '',
      isClosed: false,
      createdAt: daysAgo(3, 14, 8),
      updatedAt: daysAgo(1, 16, 30),
      firstContactDate: '2026-05-29',
      productType: 'AngelBox',
      acquisitionChannel: '展会获客',
      trafficPlatform: '线下活动',
      acquisitionAccount: '华南零售创新展',
      industry: '餐饮连锁',
      scenario: '连锁门店收银防损与库存协同',
      remark: '展会交换名片后已加微信，客户希望先看同业案例。',
      rawChatProgress: '客户提出要先评估 30 家试点门店的投入产出比。',
      dataSource: '活动导入',
      aiSuggestion: '建议先发送连锁餐饮客户案例，再引导客户确认试点门店清单。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 11, 18),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(2002, '明曜智能', 'AngelBox'),
    },
    {
      id: 2003,
      name: '顾星河',
      phone: '13580010003',
      wechatId: 'guxinghe2003',
      company: '峰联供应链',
      owner: '',
      isClosed: false,
      createdAt: daysAgo(5, 9, 45),
      updatedAt: daysAgo(0, 15, 42),
      firstContactDate: '2026-05-26',
      productType: 'AngelTablet',
      acquisitionChannel: '渠道转介绍',
      trafficPlatform: '线下活动',
      acquisitionAccount: '华东渠道伙伴',
      industry: '医药健康',
      scenario: '仓配中心巡检与异常上报移动作业',
      remark: '渠道伙伴推荐，客户已明确有年内采购计划。',
      rawChatProgress: '客户正在内部确认使用部门和试点仓库。',
      dataSource: '渠道转介绍',
      aiSuggestion: '建议下一步聚焦试点仓库范围与设备数量，推进 PoC 方案。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(0, 15, 40),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(2003, '峰联供应链', 'AngelTablet'),
    },
    {
      id: 2004,
      name: '沈可心',
      phone: '13580010004',
      wechatId: 'shenkexin2004',
      company: '数策网络',
      owner: '',
      isClosed: false,
      createdAt: daysAgo(7, 13, 26),
      updatedAt: daysAgo(2, 10, 14),
      firstContactDate: '2026-05-22',
      productType: 'AngelPhone',
      acquisitionChannel: '企微私域',
      trafficPlatform: '视频号',
      acquisitionAccount: '品牌直播间',
      industry: '3C数码',
      scenario: '区域督导移动巡店和陈列稽核',
      remark: '客户通过直播留资，希望一周内安排产品演示。',
      rawChatProgress: '销售侧尚未完成首次电话回访。',
      dataSource: '企微会话',
      aiSuggestion: '建议尽快安排 30 分钟线上演示，先验证客户的核心巡店场景。',
      closeReason: '',
      closedAt: '',
      lastSyncedAt: daysAgo(1, 18, 12),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(2004, '数策网络', 'AngelPhone'),
    },
  ]


  const generated: LeadItem[] = Array.from({ length: Math.max(count - seeded.length, 0) }, (_, index) => {
    const order = index + 1

    return {
      id: order + seeded.length,
      name: `${surnames[order % surnames.length]}${names[(order * 3) % names.length]}`,
      phone: `13${String(600000000 + order * 271).slice(0, 9)}`,
      wechatId: `wx_${order + seeded.length}`,
      company: companies[order % companies.length],
      owner: owners[order % owners.length],
      isClosed: closedFlags[order % closedFlags.length],
      createdAt: daysAgo(20 + ((order * 2) % 45), 9 + (order % 8), 10 + (order % 30)),
      updatedAt: daysAgo((order * 3) % 18, 8 + (order % 10), 5 + (order % 50)),
      firstContactDate: `2026-0${(order % 9) + 1}-${`${(order % 27) + 1}`.padStart(2, '0')}`,
      productType: productTypes[order % productTypes.length],
      acquisitionChannel: channels[order % channels.length],
      trafficPlatform: platforms[order % platforms.length],
      acquisitionAccount: accounts[order % accounts.length],
      industry: industries[order % industries.length],
      scenario: `用户关注${companies[order % companies.length]}的防损改造与人效提升。`,
      remark: '',
      rawChatProgress: '',
      dataSource: dataSources[order % dataSources.length],
      aiSuggestion: `建议围绕 ${productTypes[order % productTypes.length]} 的 ROI 和部署周期展开沟通，优先确认采购预算与决策链路。`,
      closeReason: closedFlags[order % closedFlags.length] ? '当前预算暂未释放，建议后续定期回访。' : '',
      closedAt: closedFlags[order % closedFlags.length] ? daysAgo((order * 2) % 8, 11, 20) : '',
      lastSyncedAt: daysAgo(order % 2, 10, 20 + (order % 20)),
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords: buildFollowRecords(order + seeded.length, companies[order % companies.length], productTypes[order % productTypes.length]),
    } satisfies LeadItem
  })

  return [...seeded, ...generated, ...createImportedWecomLeads()]
}

export function getRoleOptions(): UserRole[] {
  return ['销售顾问', '销售主管', '超级管理员']
}

export function buildMockResearchReport(lead: LeadItem, generatedAt = new Date(SERVER_NOW).toISOString()): CompanyResearchReport {
  const registeredDate = new Date(lead.createdAt || SERVER_NOW)
  registeredDate.setFullYear(registeredDate.getFullYear() - ((lead.id % 8) + 3))

  return {
    generatedAt,
    industrialCommercial: {
      companyName: lead.company || `${lead.name}企业`,
      creditCode: `91310${String(lead.id).padStart(12, '0')}`,
      legalRepresentative: lead.name || '未披露',
      registeredCapital: `${800 + lead.id * 15}万元人民币`,
      establishedDate: registeredDate.toISOString().slice(0, 10),
      operatingStatus: operatingStatuses[lead.id % operatingStatuses.length],
      businessScope: `${lead.productType || '智能硬件'}销售、软件开发、信息系统集成服务、企业管理咨询。`,
      registeredAddress: `上海市浦东新区张江高科技园区创新大道 ${60 + (lead.id % 120)} 号`,
    },
    operations: {
      companySize: companySizes[lead.id % companySizes.length],
      insuredCount: `${18 + (lead.id % 160)}人`,
      tenderInfo: `近两年参与招投标 ${2 + (lead.id % 6)} 次，其中中标 ${1 + (lead.id % 4)} 次。`,
      patentInfo: `持有发明及实用新型专利 ${4 + (lead.id % 9)} 项。`,
      trademarkInfo: `已注册商标 ${3 + (lead.id % 7)} 件。`,
    },
    contact: {
      officialPhone: lead.phone || '未披露',
      email: `bd${lead.id}@${(lead.company || 'example').replace(/\s+/g, '').toLowerCase()}.com`,
      website: `https://www.${(lead.company || 'example').replace(/[^\w]/g, '').toLowerCase()}.com`,
    },
    legal: {
      enforcementInfo: lead.id % 5 === 0 ? '存在 1 条历史被执行人信息，已结案。' : '暂无被执行人信息。',
      dishonestyInfo: lead.id % 7 === 0 ? '存在历史失信被执行人记录，当前已移出名单。' : '暂无失信被执行人信息。',
      penaltyInfo: lead.id % 6 === 0 ? '近三年存在 1 条行政处罚记录，已完成整改。' : '暂无行政处罚信息。',
    },
    business: {
      mainBusiness: `${lead.industry || '零售行业'}数字化解决方案、${lead.productType || '智能终端'}集成与运营服务。`,
      supplierInfo: `核心合作供应商包括 ${lead.productType || '智能硬件'}上游模组厂商、系统集成商及区域实施服务商。`,
    },
  }
}

export function buildMockTargetedLeadFetchResults(
  params: TargetedLeadFetchParams,
  leads: LeadItem[],
): {
  rawCount: number
  cleanedCount: number
  results: TargetedLeadFetchResultItem[]
} {
  const activeChannels = params.channels.length > 0 ? params.channels : ['企业信息平台', '官网留资']
  const demandTags = params.demandTags.length > 0 ? params.demandTags : targetDemandTags.slice(0, 2)
  const industry = params.industry || industries[0]
  const companySize = params.companySize || companySizes[1]
  const region = params.region || targetRegions[0]

  const duplicateLead = leads.find((item) => item.phone && (!params.industry || item.industry === params.industry)) ?? leads[0]
  const resultCount = 6

  const results: TargetedLeadFetchResultItem[] = Array.from({ length: resultCount }, (_, index) => {
    const idSeed = Date.now() + index
    const company = `${targetCompanyPrefixes[index % targetCompanyPrefixes.length]}${industry.replace(/\s+/g, '')}${targetCompanySuffixes[index % targetCompanySuffixes.length]}`
    const contactName = `${surnames[(index + 4) % surnames.length]}${names[(index + 6) % names.length]}`
    const phone = `13${String(700000000 + index * 371 + demandTags.length * 29).slice(0, 9)}`

    return {
      id: `targeted-${idSeed}`,
      company,
      name: contactName,
      phone,
      industry,
      companySize: index % 2 === 0 ? companySize : companySizes[(index + 1) % companySizes.length],
      region: index % 2 === 0 ? region : targetRegions[(index + 2) % targetRegions.length],
      demandTags: [
        demandTags[index % demandTags.length],
        targetDemandTags[(index + 2) % targetDemandTags.length],
      ].filter((value, position, array) => array.indexOf(value) === position),
      sourceChannel: activeChannels[index % activeChannels.length],
      score: 92 - index * 4,
      summary: `画像匹配度高，近期在${activeChannels[index % activeChannels.length]}出现${demandTags[index % demandTags.length]}相关信号，适合优先触达。`,
      status: 'ready',
    }
  })

  if (duplicateLead) {
    results[0] = {
      ...results[0],
      company: duplicateLead.company,
      name: duplicateLead.name || results[0].name,
      phone: duplicateLead.phone,
      industry: duplicateLead.industry || results[0].industry,
      companySize,
      region,
      summary: `命中现有企业资料库，已与当前公海/私域线索发生重合，可用于验证系统去重能力。`,
      status: 'duplicate',
    }
  }

  return {
    rawCount: resultCount + 11,
    cleanedCount: results.length,
    results,
  }
}
