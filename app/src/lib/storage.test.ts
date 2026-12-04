import { describe, expect, it } from 'vitest'
import { createMimmyDemo } from './demo'
import { loadDb, saveDb, withoutDemo, type Kv } from './storage'
import { DB_KEY } from './types'

function memoryKv(initial: Record<string, string> = {}): Kv & { dump: Record<string, string> } {
  const dump = { ...initial }
  return {
    dump,
    getItem: (key) => (key in dump ? dump[key] : null),
    setItem: (key, value) => {
      dump[key] = value
    },
    removeItem: (key) => {
      delete dump[key]
    },
  }
}

describe('storage', () => {
  it('keeps an existing pet and unknown fields when a dose check is added', () => {
    const kv = memoryKv({
      [DB_KEY]: JSON.stringify({
        pets: [{ id: 'pet-real', name: '旺財', species: 'dog', conditions: ['皮膚'], meds: [], photo: 'data:image/png' }],
        records: [{ id: 'r1', petId: 'pet-real', date: '2026-12-01', type: 'poo', value: 1 }],
        expenses: [],
        sessions: [{ id: 's1', petId: 'pet-real' }],
        funds: { 'pet-real': { target: 1000, saved: 20 } },
        cases: [],
        aidQA: [],
        foodStocks: { 'pet-real': { bagG: 100 } },
        vaccines: [],
        customFlag: true,
      }),
    })
    const loaded = loadDb(kv)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.db.pets[0].name).toBe('旺財')
    expect(loaded.db.pets[0].photo).toBe('data:image/png')
    loaded.db.doseChecks.push({
      id: 'd1',
      petId: 'pet-real',
      date: '2026-12-04',
      time: '08:00',
      takenAt: '2026-12-04T00:00:00.000Z',
      minutesOff: 0,
    })
    saveDb(kv, loaded.db)
    const again = loadDb(kv)
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.db.pets).toHaveLength(1)
    expect(again.db.pets[0].photo).toBe('data:image/png')
    expect(again.db.records).toHaveLength(1)
    expect(again.db.funds['pet-real']).toEqual({ target: 1000, saved: 20 })
    expect(again.db.customFlag).toBe(true)
    expect(again.db.doseChecks).toHaveLength(1)
  })

  it('does not replace corrupt data with an empty database', () => {
    const kv = memoryKv({ [DB_KEY]: '{oops' })
    const loaded = loadDb(kv)
    expect(loaded.ok).toBe(false)
    expect(kv.dump[DB_KEY]).toBe('{oops')
  })

  it('removes only the demo pet', () => {
    const demo = createMimmyDemo(new Date(2026, 11, 4, 12))
    demo.pets.push({ id: 'pet-real', name: '芝麻', species: 'dog', conditions: [], meds: [] })
    demo.records.push({ id: 'real-1', petId: 'pet-real', date: '2026-12-02', type: 'weight', value: 6.2, unit: 'kg' })
    const next = withoutDemo(demo)
    expect(next.pets.map((pet) => pet.name)).toEqual(['芝麻'])
    expect(next.records.every((row) => row.petId === 'pet-real')).toBe(true)
    expect(next.doseChecks.every((row) => row.petId !== 'pet-demo-mimmy')).toBe(true)
  })
})
