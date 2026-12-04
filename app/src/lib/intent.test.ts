import { describe, expect, it } from 'vitest'
import { classifyIntent } from './intent'

describe('classifyIntent', () => {
  it('does not treat 心臘病 kinds as a poop diary lookup', () => {
    const intent = classifyIntent('狗嘅心臘病有幾多種？')
    expect(intent?.intent).toBe('question')
    expect(JSON.stringify(intent)).not.toContain('poo')
  })

  it('keeps the heart-disease wording from the earlier bug as knowledge', () => {
    expect(classifyIntent('狗嘅心臟病有幾多種？')?.intent).toBe('question')
  })

  it('still counts poop when the subject is named', () => {
    expect(classifyIntent('今個月便便幾多次')).toEqual({
      intent: 'query',
      query: { about: 'poo', period: 'month' },
    })
  })

  it('counts spending instead of defaulting to poop', () => {
    expect(classifyIntent('今個月使咗幾多')).toEqual({
      intent: 'query',
      query: { about: 'expense', period: 'month' },
    })
  })

  it('does not invent a subject for a bare 幾多', () => {
    expect(classifyIntent('一共有幾多？')?.intent).toBe('question')
  })

  it('logs a concrete poop note as a record', () => {
    const intent = classifyIntent('今朝屙咗 2 次')
    expect(intent?.intent).toBe('record')
    if (intent?.intent === 'record') expect(intent.recordEntries[0]).toMatchObject({ type: 'poo', value: 2 })
  })
})
