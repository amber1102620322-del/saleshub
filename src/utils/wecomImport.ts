import type { FollowRecord, FollowRecordSpeakerRole, LeadItem } from '@/types/app'
import { importedWecomLeadRows, type ImportedWecomLeadRow } from '@/data/wecomImportedLeadRows'

const DEFAULT_YEAR = 2026
const MISSING_VALUE_SET = new Set(['', '信息缺失', '待确认', '群内的'])

type ParsedChatMessage = {
  time: string
  speaker: string
  speakerRole: FollowRecordSpeakerRole
  content: string
}

export function createImportedWecomLeads(): LeadItem[] {
  return importedWecomLeadRows.map((row, index) => {
    const id = 3000 + index + 1
    const createdAt = normalizeCreatedAt(row.createdAt, row.firstContactDate)
    const firstContactDate = normalizeDateOnly(row.firstContactDate, createdAt)
    const company = normalizeCompany(row.company, row._row)
    const name = normalizeName(row.name, company, row._row)
    const phone = normalizePhone(row.phone, row._row)
    const progress = normalizeProgress(row.progress)
    const followRecords = buildFollowRecordsFromChat(row, company)
    const lastSyncedAt = followRecords[0]?.eventTime ?? createdAt
    const lastCustomerMessage = findLatestMessage(followRecords, 'customer')
    const latestSuggestion = buildAiSuggestion(progress, row.scenario, row.productType, lastCustomerMessage)

    return {
      id,
      name,
      phone,
      wechatId: `wecom_import_${id}`,
      company,
      owner: '',
      level: inferLeadLevel(row, progress),
      isClosed: false,
      createdAt,
      updatedAt: lastSyncedAt,
      firstContactDate,
      productType: sanitizeValue(row.productType, '端侧智能体/算力盒'),
      acquisitionChannel: '企微私域',
      trafficPlatform: '企业微信',
      acquisitionAccount: '企微聊天导入',
      industry: sanitizeValue(row.industry, '智能制造'),
      scenario: sanitizeValue(row.scenario, '待补充业务场景'),
      remark: progress || sanitizeValue(row.scenario, '待补充业务场景'),
      rawChatProgress: progress || '已完成企微聊天记录导入。',
      dataSource: '企微聊天导入',
      aiSuggestion: latestSuggestion,
      closeReason: '',
      closedAt: '',
      lastSyncedAt,
      researchStatus: 'idle',
      researchRequestedAt: '',
      researchCompletedAt: '',
      researchReport: null,
      nurtureStatus: 'disabled',
      nurtureStartedAt: '',
      nurtureStoppedAt: '',
      nurtureDailyReports: [],
      followRecords,
    } satisfies LeadItem
  })
}

function buildFollowRecordsFromChat(row: ImportedWecomLeadRow, company: string): FollowRecord[] {
  const messages = parseChatMessages(row)
  if (messages.length === 0) {
    return []
  }

  const buckets = new Map<string, ParsedChatMessage[]>()
  messages.forEach((message) => {
    const key = getTwoHourBucketKey(message.time)
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.push(message)
      return
    }
    buckets.set(key, [message])
  })

  return Array.from(buckets.entries())
    .sort((left, right) => new Date(right[0]).getTime() - new Date(left[0]).getTime())
    .map(([bucketKey, bucketMessages], index) => buildSystemRecordFromBucket(row, company, bucketKey, bucketMessages, index))
}

function buildSystemRecordFromBucket(
  row: ImportedWecomLeadRow,
  company: string,
  bucketKey: string,
  bucketMessages: ParsedChatMessage[],
  index: number,
): FollowRecord {
  const eventTime = bucketMessages[bucketMessages.length - 1]?.time ?? bucketKey
  const progressHint = normalizeProgress(row.progress)
  const firstCustomerMessage = bucketMessages.find((message) => message.speakerRole === 'customer')?.content ?? ''
  const summaryFocus = trimText(progressHint || firstCustomerMessage || row.scenario, 34)
  const contentWindow = formatBucketWindow(bucketKey)
  const recordId = `wecom-import-${row._row}-${bucketKey.replace(/[:+]/g, '-')}-${index + 1}`

  return {
    id: recordId,
    source: 'system',
    type: 'text_sync',
    title: '企微聊天记录同步',
    eventTime,
    operator: '系统',
    summary: `系统按 2 小时增量同步到 ${company} 的企微会话，共 ${bucketMessages.length} 条，当前重点为${summaryFocus}。`,
    content: `系统已完成 ${contentWindow} 企微聊天增量同步，共 ${bucketMessages.length} 条消息。`,
    rawEntries: bucketMessages.map((message, messageIndex) => ({
      id: `${recordId}-raw-${messageIndex + 1}`,
      time: message.time,
      speaker: message.speaker,
      speakerRole: message.speakerRole,
      content: message.content,
    })),
    attachments: [],
    history: [
      {
        id: `${recordId}-history-1`,
        changedAt: eventTime,
        operator: '系统',
        description: `按 2 小时窗口自动同步企微聊天记录 ${bucketMessages.length} 条。`,
      },
    ],
  }
}

function parseChatMessages(row: ImportedWecomLeadRow): ParsedChatMessage[] {
  const mergedChat = [row.rawChat, row.rawChatExtra]
    .filter(Boolean)
    .join('\n')
    .replace(/\r\n?/g, '\n')
    .trim()
  if (!mergedChat) {
    return []
  }

  const baseYear = getBaseYear(row)
  const lines = mergedChat.split('\n')
  const messages: ParsedChatMessage[] = []
  let current: ParsedChatMessage | null = null

  lines.forEach((line) => {
    const match = line.match(/^\[(\d{2})月(\d{2})日(\d{2}):(\d{2})\] 【([^】]+)】: ?(.*)$/)
    if (match) {
      if (current) {
        current.content = current.content.trim()
        messages.push(current)
      }
      const [, month, day, hour, minute, label, content] = match
      current = {
        time: buildChatTimestamp(baseYear, month, day, hour, minute),
        speaker: label.includes('我司人员') ? '祥承' : '客户',
        speakerRole: label.includes('我司人员') ? 'internal' : 'customer',
        content: content.trim(),
      }
      return
    }

    if (!current) {
      return
    }

    const normalizedLine = line.trim()
    if (!normalizedLine) {
      current.content += '\n'
      return
    }
    if (normalizedLine.startsWith('=====')) {
      return
    }
    current.content += `\n${normalizedLine}`
  })

  if (current) {
    current.content = current.content.trim()
    messages.push(current)
  }

  const dedupedMessages = dedupeMessages(messages)

  return dedupedMessages
    .map((message) => ({
      ...message,
      content: cleanupMessageContent(message.content),
    }))
    .filter((message) => message.content)
    .sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime())
}

function cleanupMessageContent(content: string) {
  return content
    .replace(/\n{3,}/g, '\n\n')
    .replace(/=====.*?=====+/g, '')
    .trim()
}

function findLatestMessage(records: FollowRecord[], speakerRole: FollowRecordSpeakerRole) {
  const entries = records
    .flatMap((record) => record.rawEntries)
    .filter((entry) => entry.speakerRole === speakerRole)
    .sort((left, right) => new Date(right.time).getTime() - new Date(left.time).getTime())
  return entries[0]?.content ?? ''
}

function buildAiSuggestion(progress: string, scenario: string, productType: string, lastCustomerMessage: string) {
  const customerIntent = trimText(lastCustomerMessage || progress || scenario, 40)
  const productText = sanitizeValue(productType, '当前方案')
  return `建议围绕${productText}继续推进，优先回应“${customerIntent}”，并在下一轮沟通中确认预算、试点范围和决策节点。`
}

function inferLeadLevel(row: ImportedWecomLeadRow, progress: string): LeadItem['level'] {
  if (row.currentStatus === '确定立项') {
    return 'A'
  }
  if (progress && progress !== '无进展') {
    return 'B'
  }
  return 'C'
}

function normalizeCreatedAt(value: string, fallbackDate: string) {
  const normalized = sanitizeValue(value)
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})-(\d{2})$/)
  if (match) {
    const [, year, month, day, hour, minute, second] = match
    return `${year}-${month}-${day}T${hour}:${minute}:${second}+08:00`
  }

  const dateOnly = normalizeDateOnly(fallbackDate)
  return `${dateOnly}T09:00:00+08:00`
}

function normalizeDateOnly(value: string, fallbackIso = `${DEFAULT_YEAR}-06-01T09:00:00+08:00`) {
  const normalized = sanitizeValue(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return normalized
  }
  return fallbackIso.slice(0, 10)
}

function normalizeCompany(company: string, rowNumber: number) {
  const normalized = sanitizeValue(company)
  return normalized || `待确认企业${rowNumber}`
}

function normalizeName(name: string, company: string, rowNumber: number) {
  const normalized = sanitizeValue(name)
  if (normalized) {
    return normalized
  }
  if (company.startsWith('待确认企业')) {
    return `待确认联系人${rowNumber}`
  }
  return `${company.slice(0, 6)}联系人`
}

function normalizePhone(phone: string, rowNumber: number) {
  const digits = sanitizeValue(phone).replace(/\D/g, '')
  if (digits.length === 11) {
    return digits
  }
  return `1399000${String(rowNumber).padStart(4, '0')}`.slice(0, 11)
}

function normalizeProgress(progress: string) {
  const normalized = sanitizeValue(progress)
  if (!normalized || normalized === '无进展') {
    return normalized
  }
  return normalized
    .split(/[；\n]/)
    .map((item) => item.trim().replace(/^\d{4}-\d{2}-\d{2}：/, ''))
    .filter(Boolean)
    .slice(0, 3)
    .join('；')
}

function sanitizeValue(value: string, fallback = '') {
  const normalized = (value || '').trim()
  if (MISSING_VALUE_SET.has(normalized)) {
    return fallback
  }
  return normalized || fallback
}

function getBaseYear(row: ImportedWecomLeadRow) {
  const createdAt = sanitizeValue(row.createdAt)
  const fromCreated = createdAt.match(/^(\d{4})-/)?.[1]
  if (fromCreated) {
    return Number(fromCreated)
  }
  const firstContactDate = sanitizeValue(row.firstContactDate)
  const fromFirstContact = firstContactDate.match(/^(\d{4})-/)?.[1]
  if (fromFirstContact) {
    return Number(fromFirstContact)
  }
  return DEFAULT_YEAR
}

function buildChatTimestamp(year: number, month: string, day: string, hour: string, minute: string) {
  return `${year}-${month}-${day}T${hour}:${minute}:00+08:00`
}

function getTwoHourBucketKey(time: string) {
  const match = time.match(/^(\d{4}-\d{2}-\d{2})T(\d{2})/)
  if (match) {
    const [, datePart, hourText] = match
    const bucketHour = Math.floor(Number(hourText) / 2) * 2
    return `${datePart}T${`${bucketHour}`.padStart(2, '0')}:00:00+08:00`
  }

  const date = new Date(time)
  return `${date.toISOString().slice(0, 10)}T${`${Math.floor(date.getUTCHours() / 2) * 2}`.padStart(2, '0')}:00:00+08:00`
}

function formatBucketWindow(bucketKey: string) {
  const match = bucketKey.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):/)
  if (!match) {
    return '00:00-01:59'
  }

  const startHour = Number(match[2])
  const endHour = startHour + 1
  return `${`${startHour}`.padStart(2, '0')}:00-${`${endHour}`.padStart(2, '0')}:59`
}

function dedupeMessages(messages: ParsedChatMessage[]) {
  const seen = new Set<string>()
  return messages.filter((message) => {
    const key = `${message.time}|${message.speakerRole}|${message.content}`
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

function trimText(text: string, maxLength: number) {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLength) {
    return normalized
  }
  return `${normalized.slice(0, maxLength)}...`
}
