import { describe, expect, it } from 'vitest'
import { searchCatalog } from './catalog'
import { installDemo } from './demo'
import { lookupFood } from './foods'
import { estimateClaim } from './pantry'
import { parsePhotoJson } from './photo'
import { smartReminders } from './reminders'
import { decodeShare } from './share'
import { emptyDb } from './storage'
import type { Pet } from './types'

describe('restored product surface', () => {
  it('finds the food pantry from the feature catalog', () => {
    const hits = searchCatalog('糧倉').flatMap((section) => section.items.map((item) => item.name))
    expect(hits).toContain('糧倉')
  })

  it('marks grapes as toxic for dogs', () => {
    expect(lookupFood('提子', 'dog')?.level).toBe('toxic')
    expect(lookupFood('南瓜', 'cat')?.level).toBe('safe')
  })

  it('estimates a claim from the copay percent', () => {
    expect(estimateClaim(1000, 30)).toEqual({ payout: 700, selfPay: 300 })
  })

  it('does not mix a demo into a profile that already has a real pet', () => {
    const db = emptyDb()
    db.pets.push({ id: 'pet-real', name: '旺財', species: 'dog', conditions: [], meds: [] })
    const next = installDemo(db, 'mimmy', new Date(2026, 11, 4))
    expect(next).toBe(db)
    expect(next.pets.map((pet) => pet.name)).toEqual(['旺財'])
  })

  it('reminds a heart patient when today has no breathing log', () => {
    const pet: Pet = { id: 'p', name: 'Mimmy', species: 'cat', conditions: ['心臟病'], meds: [] }
    const notes = smartReminders(pet, emptyDb(), new Date(2026, 11, 4, 9))
    expect(notes.some((line) => line.includes('未量睡眠呼吸'))).toBe(true)
  })

  it('parses a photo classification without writing anything', () => {
    const parsed = parsePhotoJson('```json\n{"type":"poo","fields":{"shape":"條狀正常","color":"啡色"},"summary":"一條啡便"}\n```')
    expect(parsed?.type).toBe('poo')
    expect(parsed?.fields.shape).toBe('條狀正常')
  })

  it('reads an uncompressed snapshot link', async () => {
    const json = JSON.stringify({ t: 'vet', v: 1, created: '2026-12-04', pet: { name: 'Mimmy' } })
    const bytes = new TextEncoder().encode(json)
    let raw = ''
    for (const byte of bytes) raw += String.fromCharCode(byte)
    const hash = `#s=u1.${btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`
    const snapshot = await decodeShare(hash)
    expect(snapshot?.pet.name).toBe('Mimmy')
  })
})
