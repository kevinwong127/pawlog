import { describe, expect, it } from 'vitest'
import { answerLocal } from './answer'
import { createMimmyDemo } from './demo'
import { buildSystemPrompt } from './gemini'
import { punctuality, slotStateLabel, todaySlots } from './meds'

const now = new Date(2026, 11, 4, 15, 0, 0)

describe('Mimmy demo assistant', () => {
  const db = createMimmyDemo(now)
  const pet = db.pets[0]

  it('answers dog heart-disease kinds without a diary count', () => {
    const reply = answerLocal('狗嘅心臘病有幾多種？', pet, db, now)
    expect(reply.kind).toBe('knowledge')
    expect(reply.text).toContain('瓣膜')
    expect(reply.text).toContain('心肌')
    expect(reply.text).toContain('心律')
    expect(reply.text).not.toMatch(/便便共\s*[1-9]/)
    expect(reply.text).not.toMatch(/共\s*[1-9]\s*次/)
  })

  it('uses the real December poop total', () => {
    const reply = answerLocal('今個月便便幾多次', pet, db, now)
    expect(reply.text).toContain('便便共 3 次')
    expect(reply.text).toContain('4 日有記錄')
  })

  it('says zero instead of inventing a count when the log is empty', () => {
    const empty = { ...db, records: db.records.filter((row) => row.type !== 'poo') }
    const reply = answerLocal('今個月便便幾多次', pet, empty, now)
    expect(reply.text).toContain('便便共 0 次')
    expect(reply.text).toContain('0 日有記錄')
  })

  it('sums only the expenses that are actually stored', () => {
    const reply = answerLocal('今個月使咗幾多', pet, db, now)
    expect(reply.text).toContain('HK$ 2419')
    expect(reply.text).toContain('3 筆')
  })

  it('lists recorded breathing rates and does not add a poop count', () => {
    const reply = answerLocal('近幾日呼吸率點？', pet, db, now)
    expect(reply.text).toContain('34')
    expect(reply.text).toContain('42')
    expect(reply.text).not.toMatch(/便便共/)
  })

  it('leads emergencies to a vet and does not diagnose', () => {
    const reply = answerLocal('佢而家張口呼吸，叫唔醒', pet, db, now)
    expect(reply.emergency).toBe(true)
    expect(reply.text).toContain('建議即刻去 24 小時獸醫')
    expect(reply.text).toContain('唔能夠取代獸醫')
    expect(reply.text).not.toContain('確診為')
    expect(reply.text).not.toMatch(/便便共/)
  })

  it('grounds medication questions in the schedule', () => {
    const reply = answerLocal('Mimmy 食緊咩藥？要注意咩？', pet, db, now)
    expect(reply.text).toContain('Clopidogrel')
    expect(reply.text).toContain('¼ 粒')
    expect(reply.text).toContain('Furosemide')
    expect(reply.text).toContain('08:00')
    expect(reply.text).toContain('20:00')
    expect(reply.text).toContain('青霉素')
  })
})

describe('medication states', () => {
  const db = createMimmyDemo(now)
  const pet = db.pets[0]

  it('shows missed, taken and late from the sample clock', () => {
    const today = todaySlots(db, pet, now).map(slotStateLabel)
    expect(today).toContain('錯過')
    expect(today).toContain('未到')
    const score = punctuality(db, pet, now, 14)
    expect(score.punctual).toBeGreaterThan(0)
    expect(score.late).toBeGreaterThan(0)
    expect(score.missed).toBeGreaterThan(0)
    expect(score.rate).not.toBeNull()
  })
})

describe('gemini prompt', () => {
  const db = createMimmyDemo(now)
  const pet = db.pets[0]

  it('wraps a real key call in the same safety rules and hides diary counts for knowledge questions', () => {
    const prompt = buildSystemPrompt(pet, db, '狗嘅心臘病有幾多種？', now)
    expect(prompt).toContain('唔可以確診')
    expect(prompt).toContain('禁止編造')
    expect(prompt).toContain('Clopidogrel')
    expect(prompt).not.toMatch(/便便共/)
    expect(prompt).not.toMatch(/AIza/)
  })

  it('includes real log numbers only for record questions', () => {
    const prompt = buildSystemPrompt(pet, db, '今個月便便幾多次', now)
    expect(prompt).toContain('便便共 3 次')
  })
})
