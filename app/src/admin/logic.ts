export type AdminRole = 'owner' | 'operations' | 'support'
export type UsageKind = 'answered' | 'failed' | 'blocked'
export type FeedbackStatus = 'open' | 'doing' | 'done'
export type SeatStatus = 'enabled' | 'paused'
export type PrivacyKind = 'export' | 'delete'
export type PrivacyStatus = 'queued' | 'done' | 'blocked'

export interface UsageEvent {
  id: string
  at: string
  kind: UsageKind
  seatId?: string
  label?: string
}

export interface Announcement {
  id: string
  title: string
  body: string
  startsAt: string
  endsAt: string
}

export interface InboxNote {
  id: string
  at: string
  text: string
}

export interface FeedbackState {
  status: FeedbackStatus
  note: string
}

export const ROLE_LABEL: Record<AdminRole, string> = {
  owner: '負責人',
  operations: '營運',
  support: '只讀支援',
}

export const FEEDBACK_LABEL: Record<FeedbackStatus, string> = {
  open: '未處理',
  doing: '處理中',
  done: '已完成',
}

const ACTIONS = ['seats', 'announce', 'feedback', 'pause', 'maintenance', 'privacy', 'accounts', 'policy'] as const
export type AdminAction = (typeof ACTIONS)[number]

export function can(role: AdminRole, action: AdminAction) {
  if (role === 'support') return false
  if (role === 'operations') return action !== 'accounts' && action !== 'policy'
  return true
}

export function localDay(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function summarizeUsage(events: UsageEvent[], now = new Date()) {
  const today = localDay(now)
  const previous = new Date(now)
  previous.setDate(previous.getDate() - 1)
  const yesterday = localDay(previous)
  const month = today.slice(0, 7)
  const on = (day: string) => events.filter((event) => localDay(new Date(event.at)) === day)
  const todays = on(today)
  const yesterdays = on(yesterday)
  const monthEvents = events.filter((event) => localDay(new Date(event.at)).startsWith(month))
  const failures = todays.filter((event) => event.kind === 'failed').length
  const yesterdayFailures = yesterdays.filter((event) => event.kind === 'failed').length
  const todayUsers = new Set(todays.map((event) => event.seatId).filter((id): id is string => Boolean(id))).size
  return {
    shared: todayUsers > 0,
    todayUsers,
    todayCalls: todays.length,
    todayFailures: failures,
    todayBlocked: todays.filter((event) => event.kind === 'blocked').length,
    monthCalls: monthEvents.length,
    monthFailures: monthEvents.filter((event) => event.kind === 'failed').length,
    thisBrowserUsed: todays.length > 0,
    cost: null as null,
    alert: failures > yesterdayFailures && failures > 0 ? '今日失敗比尋日多。計價未有連接，所以唔會顯示費用跳升。' : null,
  }
}

/** Layout preview only. Never stored as usage. */
export function demoOverview() {
  return {
    demo: true as const,
    todayUsers: 12,
    calls: 40,
    costHkd: 6.5,
    failures: 3,
    blocked: 1,
    openFeedback: 2,
    alert: '示範：今日失敗比尋日多',
  }
}

export function activeAnnouncements(items: Announcement[], now = new Date()) {
  const time = now.getTime()
  return items.filter((item) => {
    const start = new Date(item.startsAt).getTime()
    const end = new Date(item.endsAt).getTime()
    return Number.isFinite(start) && Number.isFinite(end) && start <= time && time <= end
  })
}

export function idleExpired(lastActive: number, idleMinutes: number, now = Date.now()) {
  const minutes = Number.isFinite(idleMinutes) && idleMinutes > 0 ? idleMinutes : 15
  return now - lastActive > minutes * 60 * 1000
}

export function usageByPerson(events: UsageEvent[], now = new Date()) {
  const today = localDay(now)
  const month = today.slice(0, 7)
  const rows = new Map<string, { seatId: string; label: string; today: number; month: number; failed: number; blocked: number }>()
  for (const event of events) {
    const seatId = event.seatId || ''
    if (!seatId) continue
    const row = rows.get(seatId) ?? { seatId, label: event.label || seatId, today: 0, month: 0, failed: 0, blocked: 0 }
    if (event.label) row.label = event.label
    const day = localDay(new Date(event.at))
    if (day.startsWith(month)) row.month += 1
    if (day === today) {
      row.today += 1
      if (event.kind === 'failed') row.failed += 1
      if (event.kind === 'blocked') row.blocked += 1
    }
    rows.set(seatId, row)
  }
  return [...rows.values()]
}

export function mergeTrialRoster<T extends { code: string }>(local: T[], remote: T[]) {
  const remoteCodes = new Set(remote.map((seat) => seat.code))
  return [...remote, ...local.filter((seat) => !remoteCodes.has(seat.code))]
}

export function personExperience(code: string, events: UsageEvent[], notes: { seatId: string; text: string }[], now = new Date()) {
  const usage = usageByPerson(events, now).find((row) => row.seatId === code) ?? { seatId: code, label: code, today: 0, month: 0, failed: 0, blocked: 0 }
  return { ...usage, feedback: notes.filter((note) => note.seatId === code).map((note) => note.text) }
}

export function capReached(events: UsageEvent[], cap: number, now = new Date()) {
  if (!cap || cap < 1) return false
  const today = localDay(now)
  const count = events.filter((event) => localDay(new Date(event.at)) === today).length
  return count >= cap
}

export function feedbackRows(inbox: InboxNote[], state: Record<string, FeedbackState>) {
  return inbox.map((item) => ({
    ...item,
    status: state[item.id]?.status ?? 'open' as FeedbackStatus,
    note: state[item.id]?.note ?? '',
  }))
}

export function openFeedbackCount(rows: { status: FeedbackStatus }[]) {
  return rows.filter((row) => row.status !== 'done').length
}

export async function hashPassphrase(passphrase: string, salt: string) {
  const data = new TextEncoder().encode(`${salt}:${passphrase}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function newSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
