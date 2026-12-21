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
    expect(url).toContain('projects/kevin-455a3/')
    expect(url).not.toContain('generativelanguage.googleapis.com')
    const headers = init.headers as Record<string, string>
    expect(headers['x-goog-api-key']).toBeTruthy()
    const body = JSON.parse(String(init.body)) as { contents: { parts: { text: string }[] }[] }
    expect(body.contents.at(-1)?.parts[0].text).toBe('要帶水嗎')
    expect(JSON.stringify(body)).not.toMatch(/便便共|photo|病歷/)
    expect(appCheckSiteKey.startsWith('6L')).toBe(true)
    expect(appCheckSiteKey).not.toMatch(/^AIza/)
  })
})
