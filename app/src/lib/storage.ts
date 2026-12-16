import { DB_KEY, AI_KEY, ACTIVE_PET_KEY, isDemoPet, type ChatDraft, type ChatTurn, type Med, type PawDB, type Pet } from './types'

export interface Kv {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function emptyDb(): PawDB {
  return {
    pets: [],
    records: [],
    expenses: [],
    sessions: [],
    funds: {},
    cases: [],
    aidQA: [],
    chats: [],
    foodStocks: {},
    vaccines: [],
    doseChecks: [],
  }
}

function normalizeMed(raw: Partial<Med> | null | undefined): Med {
  const med = raw ?? {}
  return {
    ...med,
    id: String(med.id ?? `med-${Math.random().toString(36).slice(2, 8)}`),
    name: String(med.name ?? '藥物'),
    dose: med.dose ? String(med.dose) : undefined,
    morning: Boolean(med.morning),
    night: Boolean(med.night),
    times: Array.isArray(med.times) ? med.times.filter((time) => typeof time === 'string') : undefined,
    remind: med.remind,
  }
}

function normalizePet(raw: Partial<Pet>): Pet {
  return {
    ...raw,
    id: String(raw.id ?? 'pet'),
    name: String(raw.name ?? '未命名'),
    species: raw.species ?? 'other',
    conditions: Array.isArray(raw.conditions) ? raw.conditions.map(String) : [],
    meds: Array.isArray(raw.meds) ? raw.meds.map((med) => normalizeMed(med)) : [],
  }
}

function normalizeChat(raw: unknown): ChatTurn | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<ChatTurn>
  if ((row.role !== 'user' && row.role !== 'assistant') || typeof row.text !== 'string' || typeof row.petId !== 'string') return null
  const draft = row.draft
  const safeDraft: ChatDraft | undefined = draft && (draft.type === 'record' || draft.type === 'expense') && typeof draft.note === 'string'
    ? { type: draft.type, recordType: draft.recordType, value: draft.value, amount: draft.amount, category: draft.category, note: draft.note }
    : undefined
  return {
    id: String(row.id ?? `chat-${row.petId}-${row.role}`),
    petId: row.petId,
    role: row.role,
    text: row.text,
    emergency: row.emergency ? true : undefined,
    draft: safeDraft,
    saved: row.saved ? true : undefined,
  }
}

export function normalizeDb(raw: Record<string, unknown>): PawDB {
  const pets = Array.isArray(raw.pets) ? raw.pets.map((pet) => normalizePet(pet as Partial<Pet>)) : []
  return {
    ...raw,
    pets,
    records: Array.isArray(raw.records) ? (raw.records as PawDB['records']) : [],
    expenses: Array.isArray(raw.expenses) ? (raw.expenses as PawDB['expenses']) : [],
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    funds: raw.funds && typeof raw.funds === 'object' ? (raw.funds as Record<string, unknown>) : {},
    cases: Array.isArray(raw.cases) ? (raw.cases as PawDB['cases']) : [],
    aidQA: Array.isArray(raw.aidQA) ? (raw.aidQA as PawDB['aidQA']) : [],
    chats: Array.isArray(raw.chats) ? raw.chats.map(normalizeChat).filter((row): row is ChatTurn => row !== null) : [],
    foodStocks: raw.foodStocks && typeof raw.foodStocks === 'object' ? (raw.foodStocks as Record<string, unknown>) : {},
    vaccines: Array.isArray(raw.vaccines) ? (raw.vaccines as PawDB['vaccines']) : [],
    doseChecks: Array.isArray(raw.doseChecks) ? (raw.doseChecks as PawDB['doseChecks']) : [],
  }
}

export type LoadResult = { ok: true; db: PawDB; fresh: boolean } | { ok: false; db: PawDB }

export function loadDb(kv: Kv): LoadResult {
  const raw = kv.getItem(DB_KEY)
  if (!raw) return { ok: true, db: emptyDb(), fresh: true }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.pets)) return { ok: false, db: emptyDb() }
    return { ok: true, db: normalizeDb(parsed), fresh: false }
  } catch {
    return { ok: false, db: emptyDb() }
  }
}

export function saveDb(kv: Kv, db: PawDB) {
  kv.setItem(DB_KEY, JSON.stringify(db))
}

export function withoutDemo(db: PawDB): PawDB {
  const demoIds = new Set(db.pets.filter((pet) => isDemoPet(pet)).map((pet) => pet.id))
  if (demoIds.size === 0) return db
  const keep = <T extends { petId?: string }>(rows: T[]) => rows.filter((row) => !row.petId || !demoIds.has(row.petId))
  const funds = { ...db.funds }
  const foodStocks = { ...db.foodStocks }
  for (const id of demoIds) {
    delete funds[id]
    delete foodStocks[id]
  }
  return {
    ...db,
    pets: db.pets.filter((pet) => !demoIds.has(pet.id)),
    records: keep(db.records),
    expenses: keep(db.expenses),
    sessions: keep(db.sessions as { petId?: string }[]),
    cases: keep(db.cases),
    aidQA: keep(db.aidQA),
    chats: keep(db.chats ?? []),
    vaccines: keep(db.vaccines),
    doseChecks: keep(db.doseChecks),
    funds,
    foodStocks,
  }
}

export function loadActivePetId(kv: Kv) {
  return kv.getItem(ACTIVE_PET_KEY)
}

export function saveActivePetId(kv: Kv, id: string) {
  kv.setItem(ACTIVE_PET_KEY, id)
}

export interface AiConfig {
  provider: 'gemini'
  apiKey: string
}

export function loadAi(kv: Kv): AiConfig | null {
  const raw = kv.getItem(AI_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { apiKey?: unknown; provider?: unknown }
    if (typeof parsed.apiKey !== 'string' || parsed.apiKey.length < 8) return null
    return { provider: 'gemini', apiKey: parsed.apiKey }
  } catch {
    return null
  }
}

export function saveAi(kv: Kv, apiKey: string | null) {
  if (!apiKey) kv.removeItem(AI_KEY)
  else kv.setItem(AI_KEY, JSON.stringify({ provider: 'gemini', apiKey }))
}
