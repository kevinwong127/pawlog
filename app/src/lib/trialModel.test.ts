import { describe, expect, it, vi } from 'vitest'
import { appCheckSiteKey } from '../admin/firebaseConfig'
import { askTrialText } from './trialModel'

describe('trial model', () => {
  it('asks through the prepared project without a caller-supplied model key', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '要帶水' }] } }] }), { status: 200 }))
    const text = await askTrialText('安全規則', '要帶水嗎', [], fetchImpl as unknown as typeof fetch)
    expect(text).toBe('要帶水')
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('firebasevertexai.googleapis.com')
    expect(url).toContain('projects/kevin-455a3/models/gemini-3.5-flash-lite:generateContent')
    expect(url).not.toContain('locations/us-central1')
    expect(url).not.toContain('generativelanguage.googleapis.com')
    const headers = init.headers as Record<string, string>
    expect(headers['x-goog-api-key']).toBeTruthy()
    const body = JSON.parse(String(init.body)) as { contents: { parts: { text: string }[] }[]; tools?: { googleSearch?: unknown }[] }
    expect(body.contents.at(-1)?.parts[0].text).toBe('要帶水嗎')
    expect(body.tools?.[0]?.googleSearch).toEqual({})
    expect(JSON.stringify(body)).not.toMatch(/便便共|photo|病歷/)
    expect(appCheckSiteKey.startsWith('6L')).toBe(true)
    expect(appCheckSiteKey).not.toMatch(/^AIza/)
  })

  it('retries without search grounding when that tool is rejected', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'googleSearch is not supported' } }), { status: 400 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '蘆薈唔好俾狗食' }] } }] }), { status: 200 }))
    const text = await askTrialText('安全規則', '狗可唔可以食蘆薈', [], fetchImpl as unknown as typeof fetch)
    expect(text).toBe('蘆薈唔好俾狗食')
    expect(text).not.toContain('未當已核實')
    expect(text).not.toContain('未能用最新網上資料核對')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const second = JSON.parse(String((fetchImpl.mock.calls[1] as unknown as [string, RequestInit])[1].body)) as { tools?: unknown }
    expect(second.tools).toBeUndefined()
  })

  it('still returns the live answer when search grounding is over quota', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'quota exceeded' } }), { status: 429 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '狗夜晚咳要睇獸醫' }] } }] }), { status: 200 }))
    const text = await askTrialText('安全規則', '狗夜晚咳', [], fetchImpl as unknown as typeof fetch)
    expect(text).toBe('狗夜晚咳要睇獸醫')
    expect(text).not.toContain('未當已核實')
    expect(text).not.toContain('未能用最新網上資料核對')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })
})
