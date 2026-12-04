import { addDays, formatDate, parseDateTime, startOfDay } from './dates'
import type { DoseCheck, Med, PawDB, Pet } from './types'

export const ON_TIME_MIN = 30
export const DUE_LEAD_MIN = 15
export const MISS_AFTER_MIN = 180
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export type SlotState = 'upcoming' | 'due' | 'taken' | 'late' | 'missed'

export interface DoseGroup {
  time: string
  label: string
  meds: Med[]
}

export interface SlotView {
  date: string
  time: string
  label: string
  meds: Med[]
  state: SlotState
  logged: boolean
  punctual: boolean
  minutesOff: number | null
}

export function medTimes(med: Med) {
  const raw = med.times !== undefined ? med.times : [...(med.morning ? ['08:00'] : []), ...(med.night ? ['20:00'] : [])]
  return [...new Set(raw.filter((time) => TIME_RE.test(time)))].sort()
}

export function timeLabel(time: string) {
  if (time === '08:00') return '早藥'
  if (time === '20:00') return '夜藥'
  return `${time} 藥`
}

export function doseGroups(meds: Med[], onlyRemind = false): DoseGroup[] {
  const map = new Map<string, Med[]>()
  for (const med of meds) {
    if (onlyRemind && med.remind === false) continue
    for (const time of medTimes(med)) {
      map.set(time, [...(map.get(time) ?? []), med])
    }
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, grouped]) => ({ time, label: timeLabel(time), meds: grouped }))
}

export function syncMedFlags(med: Med): Med {
  const times = medTimes({ ...med, times: med.times ?? medTimes(med) })
  return {
    ...med,
    times,
    morning: times.includes('08:00'),
    night: times.includes('20:00'),
  }
}

function legacyTaken(db: PawDB, petId: string, date: string, time: string) {
  const label = timeLabel(time)
  const record = db.records.find(
    (item) => item.petId === petId && item.date === date && item.type === 'med' && (item.note ?? '').startsWith(label),
  )
  if (!record) return null
  const takenAt = parseDateTime(date, record.time || time)
  const scheduled = parseDateTime(date, time)
  return {
    takenAt: takenAt.toISOString(),
    minutesOff: Math.round((takenAt.getTime() - scheduled.getTime()) / 60000),
  }
}

export function takenInfo(db: PawDB, petId: string, date: string, time: string) {
  const check = db.doseChecks.find((item) => item.petId === petId && item.date === date && item.time === time)
  if (check) return { takenAt: check.takenAt, minutesOff: check.minutesOff }
  return legacyTaken(db, petId, date, time)
}

export function classifySlot(date: string, time: string, now: Date, taken: { minutesOff: number } | null): Pick<SlotView, 'state' | 'logged' | 'punctual' | 'minutesOff'> {
  if (taken) {
    const punctual = taken.minutesOff <= ON_TIME_MIN && taken.minutesOff >= -ON_TIME_MIN
    return {
      state: punctual ? 'taken' : 'late',
      logged: true,
      punctual,
      minutesOff: taken.minutesOff,
    }
  }
  const scheduled = parseDateTime(date, time)
  const delta = Math.round((now.getTime() - scheduled.getTime()) / 60000)
  if (delta < -DUE_LEAD_MIN) return { state: 'upcoming', logged: false, punctual: false, minutesOff: null }
  if (delta <= ON_TIME_MIN) return { state: 'due', logged: false, punctual: false, minutesOff: null }
  if (delta <= MISS_AFTER_MIN) return { state: 'late', logged: false, punctual: false, minutesOff: null }
  return { state: 'missed', logged: false, punctual: false, minutesOff: null }
}

export function slotView(db: PawDB, pet: Pet, date: string, group: DoseGroup, now: Date): SlotView {
  const taken = takenInfo(db, pet.id, date, group.time)
  return {
    date,
    time: group.time,
    label: group.label,
    meds: group.meds,
    ...classifySlot(date, group.time, now, taken),
  }
}

export function todaySlots(db: PawDB, pet: Pet, now = new Date()) {
  const date = formatDate(now)
  return doseGroups(pet.meds).map((group) => slotView(db, pet, date, group, now))
}

export function recentSlots(db: PawDB, pet: Pet, now = new Date(), days = 7) {
  const groups = doseGroups(pet.meds)
  const started = firstTrackedDate(db, pet.id)
  const rows: SlotView[] = []
  for (let offset = 1; offset <= days; offset += 1) {
    const date = formatDate(addDays(startOfDay(now), -offset))
    if (started && date < started) continue
    if (!started) continue
    for (const group of groups) rows.push(slotView(db, pet, date, group, now))
  }
  return rows
}

export function slotStateLabel(slot: SlotView) {
  if (slot.state === 'upcoming') return '未到'
  if (slot.state === 'due') return '到期'
  if (slot.state === 'taken') return '已食'
  if (slot.state === 'missed') return '錯過'
  return slot.logged ? '遲食' : '遲咗'
}

export interface Punctuality {
  days: number
  punctual: number
  late: number
  missed: number
  decided: number
  rate: number | null
}

export function firstTrackedDate(db: PawDB, petId: string) {
  const dates = [
    ...db.doseChecks.filter((item) => item.petId === petId).map((item) => item.date),
    ...db.records.filter((item) => item.petId === petId && item.type === 'med').map((item) => item.date),
  ].sort()
  return dates[0] ?? null
}

export function punctuality(db: PawDB, pet: Pet, now = new Date(), days = 14): Punctuality {
  const groups = doseGroups(pet.meds)
  const started = firstTrackedDate(db, pet.id)
  let punctual = 0
  let late = 0
  let missed = 0
  for (let offset = 0; offset < days; offset += 1) {
    const date = formatDate(addDays(startOfDay(now), -offset))
    if (offset > 0 && (!started || date < started)) continue
    for (const group of groups) {
      const slot = slotView(db, pet, date, group, now)
      if (slot.state === 'upcoming' || slot.state === 'due') continue
      if (slot.state === 'taken') punctual += 1
      else if (slot.state === 'late') late += 1
      else missed += 1
    }
  }
  const decided = punctual + late + missed
  return {
    days,
    punctual,
    late,
    missed,
    decided,
    rate: decided === 0 ? null : Math.round((punctual / decided) * 100),
  }
}

export function checkInDose(db: PawDB, pet: Pet, time: string, now = new Date()): DoseCheck {
  const date = formatDate(now)
  const scheduled = parseDateTime(date, time)
  const minutesOff = Math.round((now.getTime() - scheduled.getTime()) / 60000)
  const check: DoseCheck = {
    id: `dose-${pet.id}-${date}-${time}`,
    petId: pet.id,
    date,
    time,
    takenAt: now.toISOString(),
    minutesOff,
  }
  db.doseChecks = [check, ...db.doseChecks.filter((item) => !(item.petId === pet.id && item.date === date && item.time === time))]
  const group = doseGroups(pet.meds).find((item) => item.time === time)
  const names = (group?.meds ?? []).map((med) => `${med.name}${med.dose ? ` ${med.dose}` : ''}`).join('＋')
  db.records = [
    {
      id: `log-${check.id}`,
      petId: pet.id,
      date,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      type: 'med',
      note: `${timeLabel(time)}：${names || '已食'}`,
    },
    ...db.records.filter((item) => item.id !== `log-${check.id}`),
  ]
  return check
}

export function nextUpcoming(db: PawDB, now = new Date()) {
  const date = formatDate(now)
  for (const pet of db.pets) {
    for (const group of doseGroups(pet.meds, true)) {
      const slot = slotView(db, pet, date, group, now)
      if (slot.state === 'upcoming') return { pet, slot, when: parseDateTime(date, slot.time).getTime() }
    }
  }
  return null
}

export function openDoseAlerts(db: PawDB, now = new Date()) {
  const date = formatDate(now)
  const alerts: { pet: Pet; slot: SlotView }[] = []
  for (const pet of db.pets) {
    for (const group of doseGroups(pet.meds, true)) {
      const slot = slotView(db, pet, date, group, now)
      if (!slot.logged && (slot.state === 'due' || slot.state === 'late' || slot.state === 'missed')) {
        alerts.push({ pet, slot })
      }
    }
  }
  return alerts
}
