import { describe, expect, it } from 'vitest'
import { createBackup, mergeBackup, parseBackup } from './backup'
import { emptyDb } from './storage'
import type { Pet } from './types'

function pet(id: string, name: string, demo = false): Pet {
  return { id, name, species: 'dog', conditions: [], meds: [{ id: 'm', name: '藥', dose: '1 粒', morning: true }], demo, photo: `photo-${id}`, customNote: 'keep' }
}

describe('full backup', () => {
  it('exports the whole store, including photos and unknown fields', () => {
    const db = emptyDb()
    db.pets.push(pet('pet-a', '旺財'))
    db.records.push({ id: 'r1', petId: 'pet-a', date: '2026-12-01', type: 'weight', value: 8 })
    db.expenses.push({ id: 'e1', petId: 'pet-a', date: '2026-12-01', amount: 10, category: '醫療' })
    db.vaccines.push({ id: 'v1', petId: 'pet-a', name: '狂犬', date: '2026-01-01', nextDue: '2027-01-01' })
    db.cases.push({ id: 'c1', petId: 'pet-a', title: '跟進', status: 'active' })
    db.funds['pet-a'] = { target: 100, saved: 5 }
    db.foodStocks['pet-a'] = { bagG: 1000, startDate: '2026-12-01', dailyG: 20 }
    db.customFlag = true
    const backup = createBackup(db, new Date('2026-12-04T00:00:00.000Z'))
    expect(backup.schemaVersion).toBe(1)
    expect(backup.type).toBe('pawlog-backup')
    expect(backup.db.pets[0].photo).toBe('photo-pet-a')
    expect(backup.db.pets[0].customNote).toBe('keep')
    expect(backup.db.customFlag).toBe(true)
    expect(JSON.stringify(backup)).not.toMatch(/AIza|apiKey/)
    const again = parseBackup(JSON.stringify(backup))
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.db.records).toHaveLength(1)
    expect(again.db.funds['pet-a']).toEqual({ target: 100, saved: 5 })
    expect(again.db.customFlag).toBe(true)
  })

  it('rejects unparsable, wrong, and newer files without a database', () => {
    expect(parseBackup('not json').ok).toBe(false)
    expect(parseBackup('{"pets":[]}').ok).toBe(false)
    expect(parseBackup('{"type":"pawlog-backup","schemaVersion":2,"db":{"pets":[]}}').ok).toBe(false)
    expect(parseBackup('{"type":"pawlog-backup","schemaVersion":1,"db":{}}').ok).toBe(false)
  })

  it('merges without removing an existing real pet when ids collide', () => {
    const current = emptyDb()
    current.pets.push(pet('pet-a', '旺財'))
    current.records.push({ id: 'r-real', petId: 'pet-a', date: '2026-12-02', type: 'note', note: '原本' })
    const incoming = emptyDb()
    incoming.pets.push(pet('pet-a', '芝麻'))
    incoming.pets.push(pet('pet-b', '咪咪'))
    incoming.records.push({ id: 'r-real', petId: 'pet-a', date: '2026-12-03', type: 'note', note: '備份' })
    incoming.records.push({ id: 'r-b', petId: 'pet-b', date: '2026-12-03', type: 'weight', value: 4 })
    const merged = mergeBackup(current, incoming)
    expect(merged.pets.map((item) => item.name)).toEqual(['旺財', '芝麻', '咪咪'])
    expect(merged.records.some((row) => row.petId === 'pet-a' && row.note === '原本')).toBe(true)
    const sesame = merged.pets.find((item) => item.name === '芝麻')
    expect(sesame?.id).not.toBe('pet-a')
    expect(merged.records.some((row) => row.petId === sesame?.id && row.note === '備份')).toBe(true)
    expect(merged.records.filter((row) => row.id === 'r-real')).toHaveLength(1)
  })
})
