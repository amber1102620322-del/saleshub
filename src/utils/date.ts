import type { DateRangeValue, QuickRangeKey } from '@/types/app'

export const SERVER_NOW = new Date('2026-05-25T10:18:00+08:00')

const quickRangeLabels: Record<QuickRangeKey, string> = {
  today: '今天',
  yesterday: '昨天',
  '7d': '近7天',
  '30d': '近30天',
  month: '本月',
  lastMonth: '上月',
}

export function getQuickRangeLabel(key: QuickRangeKey) {
  return quickRangeLabels[key]
}

export function toDateInputValue(date: Date) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateInput(value: string, endOfDay = false) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0)
}

export function getTodayInputMax() {
  return toDateInputValue(SERVER_NOW)
}

export function getQuickRangeValue(key: QuickRangeKey, now = SERVER_NOW): DateRangeValue {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let start = new Date(today)
  let end = new Date(today)

  if (key === 'yesterday') {
    start.setDate(start.getDate() - 1)
    end.setDate(end.getDate() - 1)
  }

  if (key === '7d') {
    start.setDate(start.getDate() - 6)
  }

  if (key === '30d') {
    start.setDate(start.getDate() - 29)
  }

  if (key === 'month') {
    start = new Date(today.getFullYear(), today.getMonth(), 1)
  }

  if (key === 'lastMonth') {
    start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    end = new Date(today.getFullYear(), today.getMonth(), 0)
  }

  return {
    start: toDateInputValue(start),
    end: toDateInputValue(end),
  }
}

function isSameDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
}

export function formatServerTimestamp(value: string | Date, now = SERVER_NOW) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return typeof value === 'string' ? value : ''
  }
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  const hour = `${date.getHours()}`.padStart(2, '0')
  const minute = `${date.getMinutes()}`.padStart(2, '0')
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)

  if (isSameDay(date, now)) return `今天${hour}:${minute}`
  if (isSameDay(date, yesterday)) return `昨天 ${hour}:${minute}`
  if (year === now.getFullYear()) return `${month}-${day} ${hour}:${minute}`
  return `${year}-${month}-${day} ${hour}:${minute}`
}
