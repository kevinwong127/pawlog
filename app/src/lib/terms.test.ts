import { describe, expect, it } from 'vitest'
import { DB_KEY } from './types'
import {
  PLATFORM_DISCLAIMER,
  TERMS_KEY,
  TERMS_OF_USE,
  TERMS_VERSION,
  hasAcceptedCurrentTerms,
  loadTermsAcceptance,
  saveTermsAcceptance,
} from './terms'

function memoryKv(initial: Record<string, string> = {}) {
  const dump = { ...initial }
  return {
    dump,
    getItem: (key: string) => (key in dump ? dump[key] : null),
    setItem: (key: string, value: string) => {
      dump[key] = value
    },
  }
}

describe('terms acceptance', () => {
  it('requires the current terms version before the app can continue', () => {
    const kv = memoryKv()
    expect(hasAcceptedCurrentTerms(kv)).toBe(false)
    saveTermsAcceptance(kv, new Date('2026-12-31T00:00:00.000Z'))
    expect(hasAcceptedCurrentTerms(kv)).toBe(true)
    expect(loadTermsAcceptance(kv)).toEqual({ version: TERMS_VERSION, acceptedAt: '2026-12-31T00:00:00.000Z' })
  })

  it('asks again when the stored version is older', () => {
    const kv = memoryKv({
      [TERMS_KEY]: JSON.stringify({ version: '2026-01-01', acceptedAt: '2026-01-01T00:00:00.000Z' }),
    })
    expect(hasAcceptedCurrentTerms(kv)).toBe(false)
  })

  it('does not read or rewrite pet data when recording acceptance', () => {
    const petStore = JSON.stringify({
      pets: [{ id: 'pet-real', name: '旺財', species: 'dog', conditions: [], meds: [], customNote: 'keep' }],
      customFlag: true,
    })
    const kv = memoryKv({ [DB_KEY]: petStore, [TERMS_KEY]: '{oops' })
    expect(hasAcceptedCurrentTerms(kv)).toBe(false)
    expect(kv.dump[TERMS_KEY]).toBe('{oops')
    saveTermsAcceptance(kv, new Date('2026-12-31T02:00:00.000Z'))
    expect(kv.dump[DB_KEY]).toBe(petStore)
    expect(hasAcceptedCurrentTerms(kv)).toBe(true)
  })

  it('covers the required protections without a false immunity claim', () => {
    const text = `${TERMS_OF_USE}\n${PLATFORM_DISCLAIMER}`
    for (const phrase of [
      '接受條款',
      '不是獸醫服務',
      '不是診斷',
      '緊急',
      '人工智能',
      '相片',
      '語音',
      '自行負責',
      '備份',
      '現況',
      '責任限制',
      '彌償',
      'Google Gemini',
      'reCAPTCHA',
      '香港',
      '智絆 Pawlog',
    ]) {
      expect(text).toContain(phrase)
    }
    expect(text).toContain('不容許排除或限制')
    expect(text).not.toContain('今次未能用最新網上資料核對，以上未當已核實。')
    expect(text).not.toMatch(/公司編號|註冊地址|有限公司/)
    expect(PLATFORM_DISCLAIMER.startsWith('智絆 PawLog 平台免責聲明')).toBe(true)
    expect(PLATFORM_DISCLAIMER).toContain('重要聲明及定義')
    expect(PLATFORM_DISCLAIMER).toContain('提醒及通知不保證準時')
    expect(PLATFORM_DISCLAIMER).toContain('用戶責任及分享')
    expect(PLATFORM_DISCLAIMER).toContain('港幣壹佰元（HK$100）')
    expect(PLATFORM_DISCLAIMER).toContain('十二（12）個月')
    expect(PLATFORM_DISCLAIMER).toContain('香港特別行政區法院具有司法管轄權')
    expect(PLATFORM_DISCLAIMER).not.toContain('私隱政策')
  })
})
