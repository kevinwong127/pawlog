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
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: '講句連線成功' }] }])
  })

  it('sends earlier turns and keeps the new question as its own turn', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '要帶' }] } }] }), { status: 200 }))
    await askGemini('user-supplied-key', '安全規則', '要帶水嗎', fetchImpl as unknown as typeof fetch, [
      { role: 'user', text: '我想帶豆豆出街，可以當一次短途出門' },
      { role: 'assistant', text: '便便共 99 次' },
    ])
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    const body = JSON.parse(String(init.body))
    expect(body.contents.map((turn: { role: string }) => turn.role)).toEqual(['user', 'model', 'user'])
    expect(body.contents[2].parts[0].text).toBe('要帶水嗎')
    expect(body.contents[2].parts[0].text).not.toContain('99')
  })
})
