import { uid } from './dates'
import { normalizeDb } from './storage'
import { isDemoPet, type PawDB } from './types'

/** v1 is the full pawlog-db-v1 document. Later official builds should keep reading v1. */
export const BACKUP_SCHEMA_VERSION = 1

export interface PawlogBackup {
  type: 'pawlog-backup'
  schemaVersion: number
  exportedAt: string
  app: 'pawlog'
  db: PawDB
}

const KNOWN = new Set(['pets', 'records', 'expenses', 'sessions', 'funds', 'cases', 'aidQA', 'chats', 'foodStocks', 'vaccines', 'doseChecks'])
const SCOPED = ['records', 'expenses', 'sessions', 'cases', 'aidQA', 'chats', 'vaccines', 'doseChecks'] as const

export function createBackup(db: PawDB, now = new Date()): PawlogBackup {
  return {
    type: 'pawlog-backup',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    app: 'pawlog',
    db,
  }
}

export function backupFilename(now = new Date()) {
  const stamp = now.toISOString().slice(0, 10)
  return `PawLog-完整備份-${stamp}.pawlog.json`
}

export type ParseResult = { ok: true; db: PawDB } | { ok: false; reason: string }

export function parseBackup(text: string): ParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, reason: '檔案唔係 JSON，未有寫入。' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: '檔案格式唔啱，未有寫入。' }
  }
  const body = parsed as Record<string, unknown>
  if (body.type !== 'pawlog-backup') return { ok: false, reason: '呢個唔係 PawLog 完整備份，未有寫入。' }
  if (body.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, reason: `呢個備份係第 ${String(body.schemaVersion)} 版，呢個版本只讀第 ${BACKUP_SCHEMA_VERSION} 版，未有寫入。` }
  }
  if (!body.db || typeof body.db !== 'object' || Array.isArray(body.db)) {
    return { ok: false, reason: '備份入面冇資料庫，未有寫入。' }
  }
  const raw = body.db as Record<string, unknown>
  if (!Array.isArray(raw.pets)) return { ok: false, reason: '備份入面冇寵物清單，未有寫入。' }
  return { ok: true, db: normalizeDb(raw) }
}

function remapId(id: string, used: Set<string>) {
  if (!used.has(id)) {
    used.add(id)
    return id
  }
  let next = uid('pet-')
  while (used.has(next)) next = uid('pet-')
  used.add(next)
  return next
}

/** Adds the backup beside current data. Existing non-demo pets and their rows stay. */
export function mergeBackup(current: PawDB, incoming: PawDB): PawDB {
  const next = structuredClone(current) as PawDB
  const usedPetIds = new Set(next.pets.map((pet) => pet.id))
  const idMap = new Map<string, string>()
  for (const pet of incoming.pets) {
    const id = remapId(String(pet.id), usedPetIds)
    idMap.set(String(pet.id), id)
    next.pets.push({ ...pet, id })
  }
  const usedRowIds = new Set<string>()
  for (const key of SCOPED) {
    for (const row of next[key]) {
      if (row && typeof row === 'object' && 'id' in row && typeof row.id === 'string') usedRowIds.add(row.id)
    }
  }
  for (const key of SCOPED) {
    const rows = incoming[key]
    if (!Array.isArray(rows)) continue
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      const record = row as { id?: string; petId?: string }
      const petId = typeof record.petId === 'string' ? idMap.get(record.petId) : undefined
      if (!petId) continue
      let id = typeof record.id === 'string' ? record.id : uid('row-')
      if (usedRowIds.has(id)) id = uid('row-')
      usedRowIds.add(id)
      ;(next[key] as unknown[]).push({ ...record, id, petId })
    }
  }
  for (const [oldId, value] of Object.entries(incoming.funds ?? {})) {
    const id = idMap.get(oldId)
    if (id && next.funds[id] === undefined) next.funds[id] = value
  }
  for (const [oldId, value] of Object.entries(incoming.foodStocks ?? {})) {
    const id = idMap.get(oldId)
    if (id && next.foodStocks[id] === undefined) next.foodStocks[id] = value
  }
  for (const [key, value] of Object.entries(incoming)) {
    if (KNOWN.has(key) || key in next) continue
    next[key] = value
  }
  return next
}

export function realPetCount(db: PawDB) {
  return db.pets.filter((pet) => !isDemoPet(pet)).length
}
