import { addDays, daysSince, formatDate, startOfDay } from './dates'
import type { PawDB, Pet } from './types'

export const GAP_DAYS = 3
export const GAP_REMIND_KEY = 'pawlog-gap-remind-v1'

export type MissingKind = 'weight' | 'poo' | 'food' | 'breath' | 'walk' | 'recall'

export interface MissingItem {
  kind: MissingKind
  label: string
  action: string
  unit?: string
  needsValue: boolean
}

export function yesterdayDate(now = new Date()) {
  return formatDate(addDays(startOfDay(now), -1))
}

export function missingToday(pet: Pet, db: PawDB, now = new Date()): MissingItem[] {
  const today = formatDate(now)
  const rows = db.records.filter((row) => row.petId === pet.id && row.date === today)
  const items: MissingItem[] = []
  if (!rows.some((row) => row.type === 'weight')) {
    items.push({ kind: 'weight', label: '體重', action: '記體重', unit: 'kg', needsValue: true })
  }
  if (!rows.some((row) => row.type === 'poo')) {
    items.push({ kind: 'poo', label: '便便', action: '記便便', needsValue: false })
  }
  if (!rows.some((row) => row.type === 'food')) {
    items.push({ kind: 'food', label: '進食', action: '記進食', needsValue: false })
  }
  if (pet.conditions.includes('心臟病') && !rows.some((row) => row.type === 'breath')) {
    items.push({ kind: 'breath', label: '睡眠呼吸', action: '記呼吸', unit: '下/分鐘', needsValue: true })
  }
  if (pet.species === 'dog' && !rows.some((row) => row.type === 'walk')) {
    items.push({ kind: 'walk', label: '散步', action: '記散步', unit: '分鐘', needsValue: true })
  }
  if (pet.species === 'dog') {
    const trained = db.sessions.some((row) => {
      const session = row as { petId?: string; date?: string }
      return session.petId === pet.id && session.date === today
    })
    if (!trained) items.push({ kind: 'recall', label: '召回訓練', action: '記召回', needsValue: false })
  }
  return items
}

export function lastCareDate(pet: Pet, db: PawDB) {
  const dates = [
    ...db.records.filter((row) => row.petId === pet.id).map((row) => row.date),
    ...db.sessions.flatMap((row) => {
      const session = row as { petId?: string; date?: string }
      return session.petId === pet.id && session.date ? [session.date] : []
    }),
  ].filter(Boolean)
  if (dates.length === 0) return null
  return dates.sort((a, b) => b.localeCompare(a))[0]
}

export function careGapDays(pet: Pet, db: PawDB, now = new Date()) {
  const last = lastCareDate(pet, db)
  if (!last) return 0
  return daysSince(last, now)
}

export function hasCareGap(pet: Pet, db: PawDB, now = new Date()) {
  return careGapDays(pet, db, now) >= GAP_DAYS
}

interface GapMark {
  petId: string
  lastCareDate: string
  shownOn: string
}

export function loadGapMark(kv: Pick<Storage, 'getItem'> = localStorage): GapMark | null {
  const raw = kv.getItem(GAP_REMIND_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<GapMark>
    if (typeof parsed.petId !== 'string' || typeof parsed.lastCareDate !== 'string' || typeof parsed.shownOn !== 'string') return null
    return { petId: parsed.petId, lastCareDate: parsed.lastCareDate, shownOn: parsed.shownOn }
  } catch {
    return null
  }
}

export function shouldShowGapReminder(pet: Pet, db: PawDB, now = new Date(), kv: Pick<Storage, 'getItem'> = localStorage) {
  if (!hasCareGap(pet, db, now)) return false
  const last = lastCareDate(pet, db)
  if (!last) return false
  const mark = loadGapMark(kv)
  return !(mark && mark.petId === pet.id && mark.lastCareDate === last)
}

export function markGapReminderShown(pet: Pet, db: PawDB, now = new Date(), kv: Pick<Storage, 'setItem' | 'getItem'> = localStorage) {
  const last = lastCareDate(pet, db)
  if (!last) return
  kv.setItem(GAP_REMIND_KEY, JSON.stringify({ petId: pet.id, lastCareDate: last, shownOn: formatDate(now) }))
}

export function reminderCoveredByMissingCard(line: string) {
  return /今日未記體重|今日未量睡眠呼吸|今日未做召回訓練/.test(line)
}
