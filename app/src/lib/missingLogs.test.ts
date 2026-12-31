import { describe, expect, it } from 'vitest'
import { emptyDb } from './storage'
import {
  GAP_DAYS,
  careGapDays,
  hasCareGap,
  markGapReminderShown,
  missingToday,
  reminderCoveredByMissingCard,
  shouldShowGapReminder,
  yesterdayDate,
} from './missingLogs'
import type { Pet } from './types'

const cat: Pet = { id: 'p1', name: '芝麻', species: 'cat', conditions: [], meds: [] }
const heart: Pet = { id: 'p2', name: 'Mimmy', species: 'cat', conditions: ['心臟病'], meds: [] }
const dog: Pet = { id: 'p3', name: '旺財', species: 'dog', conditions: [], meds: [] }
const now = new Date(2026, 11, 31, 9)

function memoryKv(initial: Record<string, string> = {}) {
  const dump = { ...initial }
  return {
    dump,
    getItem: (key: string) => (key in dump ? dump[key] : null),
    setItem: (key: string, value: string) => {
      dump[key] = value
    },
  }
}

describe('missing today', () => {
  it('lists daily items with no record today, and reuses heart and dog checks', () => {
    const db = emptyDb()
    expect(missingToday(cat, db, now).map((item) => item.kind)).toEqual(['weight', 'poo', 'food'])
    expect(missingToday(heart, db, now).map((item) => item.kind)).toEqual(['weight', 'poo', 'food', 'breath'])
    expect(missingToday(dog, db, now).map((item) => item.kind)).toEqual(['weight', 'poo', 'food', 'walk', 'recall'])
  })

  it('drops an item after today already has that record', () => {
    const db = emptyDb()
    db.records.push({ id: 'r1', petId: 'p1', date: '2026-12-31', type: 'weight', value: 4.2, unit: 'kg' })
    db.records.push({ id: 'r2', petId: 'p1', date: '2026-12-30', type: 'poo', value: 1 })
    expect(missingToday(cat, db, now).map((item) => item.kind)).toEqual(['poo', 'food'])
  })

  it('treats three days since the last care record as a gap', () => {
    const db = emptyDb()
    db.records.push({ id: 'r1', petId: 'p1', date: '2026-12-28', type: 'poo', value: 1 })
    expect(GAP_DAYS).toBe(3)
    expect(careGapDays(cat, db, now)).toBe(3)
    expect(hasCareGap(cat, db, now)).toBe(true)
    db.records.push({ id: 'r2', petId: 'p1', date: '2026-12-29', type: 'food', note: '朝餐：食晒' })
    expect(hasCareGap(cat, db, now)).toBe(false)
  })

  it('shows the gap reminder once for the same last record date', () => {
    const db = emptyDb()
    db.records.push({ id: 'r1', petId: 'p1', date: '2026-12-27', type: 'weight', value: 4 })
    const kv = memoryKv()
    expect(shouldShowGapReminder(cat, db, now, kv)).toBe(true)
    markGapReminderShown(cat, db, now, kv)
    expect(shouldShowGapReminder(cat, db, now, kv)).toBe(false)
    expect(yesterdayDate(now)).toBe('2026-12-30')
    expect(reminderCoveredByMissingCard('⚖️ 今日未記體重，順手磅一磅')).toBe(true)
    expect(reminderCoveredByMissingCard('🌾 袋糧仲夠食 8 日，記得買糧')).toBe(false)
  })

  it('does not treat a pet with no records as a multi-day gap', () => {
    expect(hasCareGap(cat, emptyDb(), now)).toBe(false)
    expect(shouldShowGapReminder(cat, emptyDb(), now, memoryKv())).toBe(false)
  })
})
