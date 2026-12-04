import { describe, expect, it } from 'vitest'
import { emptyDb } from './storage'
import { slotStateLabel, todaySlots } from './meds'
import type { Pet } from './types'

const now = new Date(2026, 11, 4, 9, 0, 0)

describe('legacy medication flags', () => {
  it('turns morning and night flags into 08:00 and 20:00', () => {
    const pet: Pet = {
      id: 'pet-real',
      name: '旺財',
      species: 'dog',
      conditions: [],
      meds: [{ id: 'm1', name: '杜蟲藥', dose: '1 粒', morning: true, night: true }],
    }
    const db = emptyDb()
    db.pets = [pet]
    const slots = todaySlots(db, pet, now)
    expect(slots.map((slot) => `${slot.time} ${slotStateLabel(slot)}`)).toEqual(['08:00 遲咗', '20:00 未到'])
  })

  it('treats an existing 早藥 record as taken', () => {
    const pet: Pet = {
      id: 'pet-real',
      name: '旺財',
      species: 'dog',
      conditions: [],
      meds: [{ id: 'm1', name: '杜蟲藥', dose: '1 粒', morning: true, night: false }],
    }
    const db = emptyDb()
    db.records.push({ id: 'r1', petId: pet.id, date: '2026-12-04', time: '08:05', type: 'med', note: '早藥：杜蟲藥 1 粒' })
    const [slot] = todaySlots(db, pet, now)
    expect(slotStateLabel(slot)).toBe('已食')
    expect(slot.punctual).toBe(true)
  })
})
