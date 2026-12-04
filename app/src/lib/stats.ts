import { formatDate, inPeriod, type Period } from './dates'
import type { PawDB, Pet } from './types'

export function sumRecords(db: PawDB, pet: Pet, type: string, period: Period, now: Date) {
  const list = db.records.filter((row) => row.petId === pet.id && row.type === type && inPeriod(row.date, period, now))
  const total = list.reduce((sum, row) => sum + (typeof row.value === 'number' ? row.value : 1), 0)
  const days = new Set(list.map((row) => row.date)).size
  return { list, total, days }
}

export function expenseSum(db: PawDB, pet: Pet, period: Period, now: Date) {
  const list = db.expenses.filter((row) => row.petId === pet.id && inPeriod(row.date, period, now))
  const total = list.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  return { list, total, count: list.length }
}

export function dailySeries(db: PawDB, pet: Pet, type: string, now: Date, days: number, mode: 'sum' | 'last') {
  const rows = recentValues(db, pet, type, now, days)
  const map = new Map<string, number>()
  for (const row of rows) {
    const value = row.value ?? 0
    if (mode === 'sum') map.set(row.date, (map.get(row.date) ?? 0) + value)
    else map.set(row.date, value)
  }
  return [...map.entries()].map(([date, value]) => ({ date, value }))
}

export function recentValues(db: PawDB, pet: Pet, type: string, now: Date, days = 14) {
  const start = new Date(now)
  start.setDate(start.getDate() - (days - 1))
  const from = formatDate(start)
  const to = formatDate(now)
  return db.records
    .filter((row) => row.petId === pet.id && row.type === type && row.date >= from && row.date <= to && typeof row.value === 'number')
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
}
