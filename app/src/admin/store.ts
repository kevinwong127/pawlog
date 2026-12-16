import type { Kv } from '../lib/storage'
import {
  activeAnnouncements,
  type AdminRole,
  type Announcement,
  type FeedbackState,
  type InboxNote,
  type PrivacyKind,
  type PrivacyStatus,
  type SeatStatus,
  type UsageEvent,
  type UsageKind,
} from './logic'

/** This browser only. A shared admin needs a server. These keys are not the pet database. */
export const ADMIN_KEY = 'pawlog-admin-v1'
export const PUBLIC_KEY = 'pawlog-public-v1'
export const USAGE_KEY = 'pawlog-usage-v1'
export const INBOX_KEY = 'pawlog-inbox-v1'
export const SESSION_KEY = 'pawlog-admin-session'

export interface TrialSeat {
  id: string
  code: string
  label: string
  status: SeatStatus
  expiresOn: string
  deviceLimit: number
  lastUsedAt?: string
}

export interface PrivacyRequest {
  id: string
  at: string
  kind: PrivacyKind
  status: PrivacyStatus
  outcome: string
}

export interface OpLog {
  id: string
  at: string
  actor: string
  role: AdminRole
  action: string
}

export interface AdminAccount {
  id: string
  name: string
  role: AdminRole
  salt: string
  passHash: string
}

export interface AdminDb {
  accounts: AdminAccount[]
  seats: TrialSeat[]
  announcements: Announcement[]
  feedback: Record<string, FeedbackState>
  privacy: PrivacyRequest[]
  log: OpLog[]
  assistantPaused: boolean
  maintenance: boolean
  maintenanceMessage: string
  dailyCap: number
  idleMinutes: number
}

export interface PublicNotice {
  assistantPaused: boolean
  maintenance: boolean
  maintenanceMessage: string
  dailyCap: number
  announcements: Announcement[]
}

export interface AdminSession {
  accountId: string
  name: string
  role: AdminRole
  lastActive: number
}

export const APP_VERSION = '2026.12.16'
export const APP_UPDATED = '2026-12-16'

export function emptyAdmin(): AdminDb {
  return {
    accounts: [],
    seats: [],
    announcements: [],
    feedback: {},
    privacy: [],
    log: [],
    assistantPaused: false,
    maintenance: false,
    maintenanceMessage: '智絆暫停更新一陣。紀錄同藥物仍然留喺你部機。',
    dailyCap: 0,
    idleMinutes: 15,
  }
}

function readJson<T>(kv: Kv, key: string, fallback: T): T {
  const raw = kv.getItem(key)
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw) as T
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

export function loadAdmin(kv: Kv): AdminDb {
  const raw = readJson<Partial<AdminDb> | null>(kv, ADMIN_KEY, null)
  if (!raw || typeof raw !== 'object') return emptyAdmin()
  const base = emptyAdmin()
  return {
    ...base,
    ...raw,
    accounts: Array.isArray(raw.accounts) ? raw.accounts : [],
    seats: Array.isArray(raw.seats) ? raw.seats : [],
    announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
    feedback: raw.feedback && typeof raw.feedback === 'object' ? raw.feedback : {},
    privacy: Array.isArray(raw.privacy) ? raw.privacy : [],
    log: Array.isArray(raw.log) ? raw.log : [],
  }
}

export function saveAdmin(kv: Kv, db: AdminDb) {
  kv.setItem(ADMIN_KEY, JSON.stringify(db))
  kv.setItem(PUBLIC_KEY, JSON.stringify(projectPublic(db)))
}

export function projectPublic(db: AdminDb): PublicNotice {
  return {
    assistantPaused: db.assistantPaused,
    maintenance: db.maintenance,
    maintenanceMessage: db.maintenanceMessage,
    dailyCap: db.dailyCap,
    announcements: db.announcements,
  }
}

export function loadPublic(kv: Kv): PublicNotice {
  const raw = readJson<Partial<PublicNotice> | null>(kv, PUBLIC_KEY, null)
  if (!raw || typeof raw !== 'object') {
    return { assistantPaused: false, maintenance: false, maintenanceMessage: '', dailyCap: 0, announcements: [] }
  }
  return {
    assistantPaused: Boolean(raw.assistantPaused),
    maintenance: Boolean(raw.maintenance),
    maintenanceMessage: typeof raw.maintenanceMessage === 'string' ? raw.maintenanceMessage : '',
    dailyCap: Number(raw.dailyCap) || 0,
    announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
  }
}

export function visibleAnnouncements(kv: Kv, now = new Date()) {
  return activeAnnouncements(loadPublic(kv).announcements, now)
}

export function loadUsage(kv: Kv): UsageEvent[] {
  const rows = readJson<unknown>(kv, USAGE_KEY, [])
  if (!Array.isArray(rows)) return []
  return rows.filter((row): row is UsageEvent => {
    if (!row || typeof row !== 'object') return false
    const event = row as UsageEvent
    return typeof event.at === 'string' && (event.kind === 'answered' || event.kind === 'failed' || event.kind === 'blocked')
  })
}

export function appendUsage(kv: Kv, kind: UsageKind, now = new Date()) {
  const events = loadUsage(kv)
  events.push({ id: `use-${now.getTime()}-${events.length}`, at: now.toISOString(), kind })
  kv.setItem(USAGE_KEY, JSON.stringify(events.slice(-500)))
}

export function loadInbox(kv: Kv): InboxNote[] {
  const rows = readJson<unknown>(kv, INBOX_KEY, [])
  if (!Array.isArray(rows)) return []
  return rows.filter((row): row is InboxNote => {
    if (!row || typeof row !== 'object') return false
    const note = row as InboxNote
    return typeof note.id === 'string' && typeof note.text === 'string' && typeof note.at === 'string'
  })
}

export function appendInbox(kv: Kv, text: string, now = new Date()) {
  const body = text.trim()
  if (!body) return
  const notes = loadInbox(kv)
  notes.unshift({ id: `in-${now.getTime()}`, at: now.toISOString(), text: body.slice(0, 1000) })
  kv.setItem(INBOX_KEY, JSON.stringify(notes.slice(0, 200)))
}

export function loadSession(kv: Kv): AdminSession | null {
  const raw = readJson<AdminSession | null>(kv, SESSION_KEY, null)
  if (!raw || typeof raw.accountId !== 'string' || typeof raw.lastActive !== 'number') return null
  return raw
}

export function saveSession(kv: Kv, session: AdminSession | null) {
  if (!session) kv.removeItem(SESSION_KEY)
  else kv.setItem(SESSION_KEY, JSON.stringify(session))
}

export function adminTouchesPetDb(serialized: string) {
  return serialized.includes('pawlog-db-v1')
}
