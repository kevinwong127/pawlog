import { firebaseConfig, sharedConfigured } from './firebaseConfig'
import type { Announcement, UsageKind } from './logic'
import type { PublicNotice } from './store'
import { consentBody, countCall, feedbackBody, judgeSeat, markDevice, overCap, usageBody, type SeatRecord } from './trial'
import type { TermsAcceptance } from '../lib/terms'

const DEVICE_KEY = 'pawlog-device-id'
const TRIAL_KEY = 'pawlog-trial-seat'
const DEVICE_AUTH = 'pawlog-cloud-device'
const OWNER_AUTH = 'pawlog-cloud-owner'

interface Token {
  idToken: string
  refreshToken: string
  localId: string
  expiresAt: number
}

export interface StoredTrial {
  code: string
  label: string
}

type FetchLike = typeof fetch

function base() {
  return `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`
}

export function deviceId(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const existing = storage.getItem(DEVICE_KEY)
  if (existing) return existing
  const next = crypto.randomUUID()
  storage.setItem(DEVICE_KEY, next)
  return next
}

export function storedTrial(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage): StoredTrial | null {
  const raw = storage.getItem(TRIAL_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as StoredTrial
    if (!parsed.code) return null
    return parsed
  } catch {
    return null
  }
}

export function saveTrial(seat: StoredTrial | null, storage: Pick<Storage, 'setItem' | 'removeItem'> = localStorage) {
  if (!seat) storage.removeItem(TRIAL_KEY)
  else storage.setItem(TRIAL_KEY, JSON.stringify(seat))
}

function field(value: unknown): unknown {
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const fields = Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, field(item)]))
    return { mapValue: { fields } }
  }
  return { stringValue: String(value ?? '') }
}

function fieldsOf(data: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, field(value)]))
}

function readField(value: unknown): unknown {
  if (!value || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  if ('stringValue' in row) return row.stringValue
  if ('booleanValue' in row) return row.booleanValue
  if ('integerValue' in row) return Number(row.integerValue)
  if ('doubleValue' in row) return Number(row.doubleValue)
  if ('mapValue' in row) {
    const map = row.mapValue as { fields?: Record<string, unknown> }
    return Object.fromEntries(Object.entries(map.fields ?? {}).map(([key, item]) => [key, readField(item)]))
  }
  return undefined
}

function readDoc(doc: { name?: string; fields?: Record<string, unknown> } | null): ({ id: string } & Record<string, unknown>) | null {
  if (!doc?.fields) return null
  const data = Object.fromEntries(Object.entries(doc.fields).map(([key, value]) => [key, readField(value)]))
  const id = doc.name?.split('/').pop() ?? ''
  return { id, ...data }
}

async function token(kind: 'device' | 'owner', fetcher: FetchLike): Promise<Token | null> {
  const key = kind === 'device' ? DEVICE_AUTH : OWNER_AUTH
  const raw = localStorage.getItem(key)
  if (!raw) return null
  const saved = JSON.parse(raw) as Token
  if (saved.expiresAt > Date.now() + 60_000) return saved
  const response = await fetcher(`https://securetoken.googleapis.com/v1/token?key=${firebaseConfig.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(saved.refreshToken)}`,
  })
  if (!response.ok) return null
  const next = await response.json() as { id_token: string; refresh_token: string; user_id: string; expires_in: string }
  const fresh: Token = { idToken: next.id_token, refreshToken: next.refresh_token, localId: next.user_id, expiresAt: Date.now() + Number(next.expires_in) * 1000 }
  localStorage.setItem(key, JSON.stringify(fresh))
  return fresh
}

async function sign(body: Record<string, unknown>, path: string, kind: 'device' | 'owner', fetcher: FetchLike) {
  const response = await fetcher(`https://identitytoolkit.googleapis.com/v1/${path}?key=${firebaseConfig.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json() as { idToken?: string; refreshToken?: string; localId?: string; expiresIn?: string; error?: { message?: string } }
  if (!response.ok || !data.idToken || !data.localId) return { error: data.error?.message ?? 'failed' }
  const saved: Token = { idToken: data.idToken, refreshToken: data.refreshToken ?? '', localId: data.localId, expiresAt: Date.now() + Number(data.expiresIn ?? 3600) * 1000 }
  localStorage.setItem(kind === 'device' ? DEVICE_AUTH : OWNER_AUTH, JSON.stringify(saved))
  return { token: saved }
}

export async function ensureDeviceAuth(fetcher: FetchLike = fetch) {
  if (!sharedConfigured()) return false
  if (await token('device', fetcher)) return true
  const signed = await sign({ returnSecureToken: true }, 'accounts:signUp', 'device', fetcher)
  return Boolean(signed.token)
}

function clearOwnerToken() {
  localStorage.removeItem(OWNER_AUTH)
}

export async function connectOwner(email: string, password: string, name: string, fetcher: FetchLike = fetch) {
  if (!sharedConfigured()) return 'unconfigured' as const
  let signed = await sign({ email, password, returnSecureToken: true }, 'accounts:signInWithPassword', 'owner', fetcher)
  // A missing email comes back as INVALID_LOGIN_CREDENTIALS, the same code as a wrong password.
  // Try to create the account, then treat "already exists" as a wrong password.
  if (!signed.token && (signed.error === 'EMAIL_NOT_FOUND' || signed.error === 'INVALID_LOGIN_CREDENTIALS')) {
    signed = await sign({ email, password, returnSecureToken: true }, 'accounts:signUp', 'owner', fetcher)
    if (!signed.token && signed.error === 'EMAIL_EXISTS') return 'failed' as const
  }
  if (!signed.token) return 'failed' as const
  const uid = signed.token.localId
  const existing = await authed(fetcher, 'owner', `${base()}/owners/${uid}`)
  if (existing?.status === 200) {
    const doc = readDoc(existing.data as { name?: string; fields?: Record<string, unknown> })
    if (doc?.role === 'owner') return 'signed-in' as const
    clearOwnerToken()
    return 'failed' as const
  }
  const boot = await authed(fetcher, 'owner', `${base()}/meta/ownerBoot`)
  const bootDoc = boot?.status === 200 ? readDoc(boot.data as { name?: string; fields?: Record<string, unknown> }) : null
  if (bootDoc && bootDoc.uid !== uid) {
    clearOwnerToken()
    return 'failed' as const
  }
  if (!bootDoc) {
    const createdBoot = await authed(fetcher, 'owner', `${base()}/meta?documentId=ownerBoot`, {
      method: 'POST',
      body: JSON.stringify({ fields: fieldsOf({ uid }) }),
    })
    if (createdBoot?.status !== 200) {
      clearOwnerToken()
      return 'failed' as const
    }
  }
  const ownerDoc = await authed(fetcher, 'owner', `${base()}/owners?documentId=${uid}`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf({ name, role: 'owner', createdAt: new Date().toISOString() }) }),
  })
  if (ownerDoc?.status !== 200) {
    clearOwnerToken()
    return 'failed' as const
  }
  return 'created' as const
}

export async function ownerReady(fetcher: FetchLike = fetch) {
  if (!sharedConfigured()) return false
  return Boolean(await token('owner', fetcher))
}

async function authed(fetcher: FetchLike, kind: 'device' | 'owner', url: string, init: RequestInit = {}) {
  const auth = await token(kind, fetcher)
  if (!auth) return null
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${auth.idToken}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const response = await fetcher(url, { ...init, headers })
  return { status: response.status, data: await response.json().catch(() => ({})) }
}

function seatFromDoc(doc: { id: string; [key: string]: unknown } | null): SeatRecord | null {
  if (!doc) return null
  const devices = doc.devices && typeof doc.devices === 'object' ? doc.devices as Record<string, string> : {}
  return {
    code: doc.id,
    label: String(doc.label ?? ''),
    status: doc.status === 'paused' ? 'paused' : 'enabled',
    expiresOn: String(doc.expiresOn ?? ''),
    deviceLimit: Number(doc.deviceLimit ?? 1),
    devices,
    lastUsedAt: String(doc.lastUsedAt ?? ''),
    today: String(doc.today ?? ''),
    todayCount: Number(doc.todayCount ?? 0),
  }
}

export async function redeemCode(code: string, fetcher: FetchLike = fetch) {
  if (!sharedConfigured()) return { ok: false as const, reason: 'offline' as const }
  const ready = await ensureDeviceAuth(fetcher)
  if (!ready) return { ok: false as const, reason: 'offline' as const }
  const id = code.trim().toUpperCase()
  const got = await authed(fetcher, 'device', `${base()}/trialCodes/${id}`)
  if (!got || got.status === 404) return { ok: false as const, reason: 'missing' as const }
  if (got.status !== 200) return { ok: false as const, reason: 'offline' as const }
  const seat = seatFromDoc(readDoc(got.data as { name?: string; fields?: Record<string, unknown> }))
  const decision = judgeSeat(seat, deviceId(), new Date())
  if (!seat || decision !== 'ok') return { ok: false as const, reason: decision === 'ok' ? 'missing' as const : decision }
  const next = markDevice(seat, deviceId())
  const patched = await patchSeat(fetcher, next, ['devices', 'lastUsedAt'])
  if (!patched) return { ok: false as const, reason: 'offline' as const }
  saveTrial({ code: next.code, label: next.label })
  return { ok: true as const, label: next.label, code: next.code }
}

async function patchSeat(fetcher: FetchLike, seat: SeatRecord, keys: string[]) {
  const mask = keys.map((key) => `updateMask.fieldPaths=${key}`).join('&')
  const body: Record<string, unknown> = {}
  for (const key of keys) body[key] = seat[key as keyof SeatRecord]
  const result = await authed(fetcher, 'device', `${base()}/trialCodes/${seat.code}?${mask}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: fieldsOf(body) }),
  })
  return result?.status === 200
}

export async function seatGate(fetcher: FetchLike = fetch): Promise<'ok' | 'paused' | 'cap'> {
  const runtime = await loadRuntime(fetcher)
  if (runtime?.assistantPaused) return 'paused'
  const seat = storedTrial()
  if (!seat) return 'ok'
  const got = await authed(fetcher, 'device', `${base()}/trialCodes/${seat.code}`)
  const current = seatFromDoc(readDoc((got?.data ?? null) as { name?: string; fields?: Record<string, unknown> } | null))
  if (current && overCap(current, runtime?.dailyCap ?? 0)) return 'cap'
  return 'ok'
}

async function visitorIdentity(fetcher: FetchLike): Promise<{ code: string; label: string } | null> {
  const saved = storedTrial()
  if (saved) return saved
  if (!await ensureDeviceAuth(fetcher)) return null
  const raw = localStorage.getItem(DEVICE_AUTH)
  if (!raw) return null
  try {
    const token = JSON.parse(raw) as { localId?: string }
    if (!token.localId) return null
    const tail = token.localId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase()
    return { code: token.localId, label: `裝置 ${tail || '新'}` }
  } catch {
    return null
  }
}

export async function submitSharedConsent(acceptance: TermsAcceptance, fetcher: FetchLike = fetch) {
  if (!sharedConfigured()) return false
  const seat = await visitorIdentity(fetcher)
  if (!seat) return false
  const body = consentBody(seat.code, seat.label, acceptance.version, acceptance.acceptedAt)
  const id = encodeURIComponent(seat.code)
  const created = await authed(fetcher, 'device', `${base()}/consents?documentId=${id}`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf(body) }),
  })
  if (created?.status === 200) return true
  const mask = Object.keys(body).map((key) => `updateMask.fieldPaths=${key}`).join('&')
  const patched = await authed(fetcher, 'device', `${base()}/consents/${id}?${mask}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: fieldsOf(body) }),
  })
  return patched?.status === 200
}

export async function recordSharedUsage(kind: UsageKind, fetcher: FetchLike = fetch) {
  if (!sharedConfigured()) return false
  const seat = await visitorIdentity(fetcher)
  if (!seat) return false
  if (storedTrial()) {
    if (!await ensureDeviceAuth(fetcher)) return false
    const got = await authed(fetcher, 'device', `${base()}/trialCodes/${seat.code}`)
    const current = seatFromDoc(readDoc((got?.data ?? null) as { name?: string; fields?: Record<string, unknown> } | null))
    if (!current) return false
    const next = countCall(markDevice(current, deviceId()))
    const counted = await patchSeat(fetcher, next, ['devices', 'lastUsedAt', 'today', 'todayCount'])
    if (!counted) return false
  }
  const body = usageBody(seat.code, seat.label, kind)
  const created = await authed(fetcher, 'device', `${base()}/usage`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf(body) }),
  })
  return created?.status === 200
}

export async function loadRuntime(fetcher: FetchLike = fetch): Promise<PublicNotice | null> {
  if (!sharedConfigured()) return null
  let response: Response
  try {
    response = await fetcher(`${base()}/runtime/public`)
  } catch {
    return null
  }
  if (!response.ok) return null
  const doc = readDoc(await response.json())
  if (!doc) return null
  return {
    assistantPaused: Boolean(doc.assistantPaused),
    maintenance: Boolean(doc.maintenance),
    maintenanceMessage: String(doc.maintenanceMessage ?? ''),
    dailyCap: Number(doc.dailyCap ?? 0),
    announcements: [],
  }
}

export async function saveRuntime(notice: PublicNotice, fetcher: FetchLike = fetch) {
  if (!await ownerReady(fetcher)) return false
  const data = { assistantPaused: notice.assistantPaused, maintenance: notice.maintenance, maintenanceMessage: notice.maintenanceMessage, dailyCap: notice.dailyCap }
  const mask = Object.keys(data).map((key) => `updateMask.fieldPaths=${key}`).join('&')
  const existing = await fetcher(`${base()}/runtime/public`)
  const result = await authed(fetcher, 'owner', `${base()}/runtime/public${existing.ok ? `?${mask}` : ''}`, {
    method: existing.ok ? 'PATCH' : 'PATCH',
    body: JSON.stringify({ fields: fieldsOf(data) }),
  })
  if (result?.status === 200) return true
  const created = await authed(fetcher, 'owner', `${base()}/runtime?documentId=public`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf(data) }),
  })
  return created?.status === 200
}

export async function listSeats(fetcher: FetchLike = fetch): Promise<SeatRecord[] | null> {
  const result = await authed(fetcher, 'owner', `${base()}/trialCodes?pageSize=200`)
  if (!result || result.status !== 200) return null
  const docs = (result.data as { documents?: { name?: string; fields?: Record<string, unknown> }[] }).documents ?? []
  return docs.map((doc) => seatFromDoc(readDoc(doc))).filter((seat): seat is SeatRecord => Boolean(seat))
}

export async function saveSeat(seat: SeatRecord, fetcher: FetchLike = fetch) {
  const created = await authed(fetcher, 'owner', `${base()}/trialCodes?documentId=${encodeURIComponent(seat.code)}`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf({ ...seat, devices: seat.devices }) }),
  })
  return created?.status === 200
}

export async function loadUsage(fetcher: FetchLike = fetch) {
  const result = await authed(fetcher, 'owner', `${base()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'usage' }], limit: 500 } }),
  })
  if (!result || result.status !== 200 || !Array.isArray(result.data)) return null
  return result.data.map((row: { document?: { name?: string; fields?: Record<string, unknown> } }) => readDoc(row.document ?? null)).filter(Boolean)
}

export interface SharedConsent {
  seatId: string
  label: string
  agreed: boolean
  version: string
  acceptedAt: string
}

export interface OwnerSnapshot {
  events: { id: string; at: string; kind: UsageKind; seatId: string; label: string }[]
  notes: SharedFeedback[]
  privacy: SharedPrivacy[]
  consents: SharedConsent[]
  seats: { id: string; code: string; label: string; status: 'enabled' | 'paused'; expiresOn: string; deviceLimit: number; lastUsedAt?: string }[] | null
}

export async function loadOwnerSnapshot(fetcher: FetchLike = fetch): Promise<OwnerSnapshot | null> {
  if (!await ownerReady(fetcher)) return null
  const [usage, notes, privacy, seats, consents] = await Promise.all([
    loadUsage(fetcher),
    listFeedback(fetcher),
    listPrivacy(fetcher),
    listSeats(fetcher),
    listConsents(fetcher),
  ])
  return {
    events: (usage ?? []).flatMap((row) => row ? [{
      id: String(row.id ?? ''),
      at: String(row.at ?? ''),
      kind: (row.kind === 'failed' || row.kind === 'blocked' ? row.kind : 'answered') as UsageKind,
      seatId: String(row.seatId ?? ''),
      label: String(row.label ?? ''),
    }] : []),
    notes: notes ?? [],
    privacy: privacy ?? [],
    consents: consents ?? [],
    seats: seats === null ? null : seats.map((seat) => ({
      id: seat.code,
      code: seat.code,
      label: seat.label,
      status: seat.status,
      expiresOn: seat.expiresOn,
      deviceLimit: seat.deviceLimit,
      lastUsedAt: seat.lastUsedAt || undefined,
    })),
  }
}

export async function listAnnouncements(fetcher: FetchLike = fetch): Promise<Announcement[] | null> {
  const response = await fetcher(`${base()}/announcements?pageSize=50`)
  if (!response.ok) return null
  const data = await response.json() as { documents?: { name?: string; fields?: Record<string, unknown> }[] }
  return (data.documents ?? []).map((doc) => {
    const row = readDoc(doc)
    if (!row) return null
    return { id: row.id, title: String(row.title ?? ''), body: String(row.body ?? ''), startsAt: String(row.startsAt ?? ''), endsAt: String(row.endsAt ?? '') }
  }).filter((item): item is Announcement => Boolean(item))
}

export async function saveAnnouncement(item: Announcement, fetcher: FetchLike = fetch) {
  const created = await authed(fetcher, 'owner', `${base()}/announcements?documentId=${item.id}`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf({ title: item.title, body: item.body, startsAt: item.startsAt, endsAt: item.endsAt }) }),
  })
  return created?.status === 200
}

export async function submitFeedback(text: string, fetcher: FetchLike = fetch) {
  const seat = await visitorIdentity(fetcher)
  if (!seat) return false
  const body = feedbackBody(seat.code, seat.label, text)
  const created = await authed(fetcher, 'device', `${base()}/feedback`, { method: 'POST', body: JSON.stringify({ fields: fieldsOf(body) }) })
  return created?.status === 200
}

export async function submitPrivacy(kind: 'export' | 'delete', fetcher: FetchLike = fetch) {
  if (!await ensureDeviceAuth(fetcher)) return false
  const seat = storedTrial()
  const created = await authed(fetcher, 'device', `${base()}/privacyRequests`, {
    method: 'POST',
    body: JSON.stringify({ fields: fieldsOf({ at: new Date().toISOString(), kind, status: 'queued', outcome: '', seatId: seat?.code ?? '' }) }),
  })
  return created?.status === 200
}

export interface SharedFeedback {
  id: string
  at: string
  text: string
  status: 'open' | 'doing' | 'done'
  note: string
  seatId: string
  label: string
}

export interface SharedPrivacy {
  id: string
  at: string
  kind: 'export' | 'delete'
  status: 'queued' | 'done' | 'blocked'
  outcome: string
  seatId: string
}

function listDocs(data: { documents?: { name?: string; fields?: Record<string, unknown> }[] }) {
  return (data.documents ?? []).map((doc) => readDoc(doc)).filter((row): row is { id: string } & Record<string, unknown> => Boolean(row))
}

export async function listConsents(fetcher: FetchLike = fetch): Promise<SharedConsent[] | null> {
  const result = await authed(fetcher, 'owner', `${base()}/consents?pageSize=200`)
  if (!result || result.status !== 200) return null
  return listDocs(result.data as { documents?: { name?: string; fields?: Record<string, unknown> }[] }).map((row) => ({
    seatId: String(row.seatId ?? row.id ?? ''),
    label: String(row.label ?? ''),
    agreed: Boolean(row.agreed),
    version: String(row.version ?? ''),
    acceptedAt: String(row.acceptedAt ?? ''),
  })).filter((row) => row.seatId)
}

export async function listFeedback(fetcher: FetchLike = fetch): Promise<SharedFeedback[] | null> {
  const result = await authed(fetcher, 'owner', `${base()}/feedback?pageSize=100`)
  if (!result || result.status !== 200) return null
  return listDocs(result.data as { documents?: { name?: string; fields?: Record<string, unknown> }[] }).map((row) => ({
    id: row.id,
    at: String(row.at ?? ''),
    text: String(row.text ?? ''),
    status: row.status === 'doing' || row.status === 'done' ? row.status : 'open',
    note: String(row.note ?? ''),
    seatId: String(row.seatId ?? ''),
    label: String(row.label ?? ''),
  }))
}

export async function updateFeedback(id: string, status: SharedFeedback['status'], note: string, fetcher: FetchLike = fetch) {
  const mask = 'updateMask.fieldPaths=status&updateMask.fieldPaths=note'
  const result = await authed(fetcher, 'owner', `${base()}/feedback/${id}?${mask}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: fieldsOf({ status, note }) }),
  })
  return result?.status === 200
}

export async function listPrivacy(fetcher: FetchLike = fetch): Promise<SharedPrivacy[] | null> {
  const result = await authed(fetcher, 'owner', `${base()}/privacyRequests?pageSize=100`)
  if (!result || result.status !== 200) return null
  return listDocs(result.data as { documents?: { name?: string; fields?: Record<string, unknown> }[] }).map((row) => ({
    id: row.id,
    at: String(row.at ?? ''),
    kind: row.kind === 'delete' ? 'delete' : 'export',
    status: row.status === 'done' || row.status === 'blocked' ? row.status : 'queued',
    outcome: String(row.outcome ?? ''),
    seatId: String(row.seatId ?? ''),
  }))
}

export async function updatePrivacy(id: string, status: SharedPrivacy['status'], outcome: string, fetcher: FetchLike = fetch) {
  const mask = 'updateMask.fieldPaths=status&updateMask.fieldPaths=outcome'
  const result = await authed(fetcher, 'owner', `${base()}/privacyRequests/${id}?${mask}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: fieldsOf({ status, outcome }) }),
  })
  return result?.status === 200
}

export async function updateSeat(seat: SeatRecord, keys: (keyof SeatRecord)[], fetcher: FetchLike = fetch) {
  const mask = keys.map((key) => `updateMask.fieldPaths=${key}`).join('&')
  const body: Record<string, unknown> = {}
  for (const key of keys) body[key] = seat[key]
  const result = await authed(fetcher, 'owner', `${base()}/trialCodes/${seat.code}?${mask}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: fieldsOf(body) }),
  })
  return result?.status === 200
}
