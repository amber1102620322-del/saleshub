import { describe, expect, it } from 'vitest'
import { SERVER_NOW, formatServerTimestamp, getQuickRangeValue } from '@/utils/date'

describe('formatServerTimestamp', () => {
  it('按当天规则展示 今天HH:mm', () => {
    expect(formatServerTimestamp('2026-05-25T08:09:00+08:00', SERVER_NOW)).toBe('今天08:09')
  })

  it('按昨天规则展示', () => {
    expect(formatServerTimestamp('2026-05-24T18:20:00+08:00', SERVER_NOW)).toBe('昨天 18:20')
  })

  it('按当年规则展示', () => {
    expect(formatServerTimestamp('2026-03-04T09:15:00+08:00', SERVER_NOW)).toBe('03-04 09:15')
  })

  it('按跨年规则展示', () => {
    expect(formatServerTimestamp('2025-12-31T23:59:00+08:00', SERVER_NOW)).toBe('2025-12-31 23:59')
  })
})

describe('getQuickRangeValue', () => {
  it('返回近7天的起止日期', () => {
    expect(getQuickRangeValue('7d', SERVER_NOW)).toEqual({
      start: '2026-05-19',
      end: '2026-05-25',
    })
  })

  it('返回上月的起止日期', () => {
    expect(getQuickRangeValue('lastMonth', SERVER_NOW)).toEqual({
      start: '2026-04-01',
      end: '2026-04-30',
    })
  })
})
