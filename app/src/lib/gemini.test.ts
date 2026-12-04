import { describe, expect, it, vi } from 'vitest'
import { askGemini, GEMINI_MODEL } from './gemini'

describe('askGemini', () => {
  it('sends the caller key and system prompt without embedding a project key', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '連線成功' }] } }] }), { status: 200 }))
    const text = await askGemini('user-supplied-key', '安全規則', '講句連線成功', fetchImpl as unknown as typeof fetch)
    expect(text).toBe('連線成功')
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain(GEMINI_MODEL)
    expect(url).toContain('key=user-supplied-key')
    expect(url).not.toMatch(/AIza/)
    const body = JSON.parse(String(init.body))
    expect(body.system_instruction.parts[0].text).toBe('安全規則')
    expect(JSON.stringify(body)).not.toMatch(/AIza/)
  })
})
