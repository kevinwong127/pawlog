import { formatDate } from './dates'
import { isKnowledgeQuestion } from './intent'
import { doseGroups } from './meds'
import { SAFETY_RULES } from './safety'
import { expenseSum, recentValues, sumRecords } from './stats'
import type { PawDB, Pet } from './types'

export const GEMINI_MODEL = 'gemini-3.8-flash'

export class GeminiError extends Error {
  kind: 'network' | 'invalid-key' | 'quota' | 'unknown'
  constructor(kind: GeminiError['kind'], message: string) {
    super(message)
    this.kind = kind
  }
}

export function buildSystemPrompt(pet: Pet, db: PawDB, question: string, now = new Date()) {
  const meds = doseGroups(pet.meds)
    .map((group) => `${group.label} ${group.time} ${group.meds.map((med) => `${med.name}${med.dose ? ` ${med.dose}` : ''}`).join('＋')}`)
    .join('；')
  const knowledge = isKnowledgeQuestion(question)
  const lines = [
    SAFETY_RULES,
    '',
    '【呢隻寵物嘅檔案，只可以引用呢度嘅數字】',
    `名字：${pet.name}`,
    `種類：${pet.species}${pet.breed ? `，${pet.breed}` : ''}`,
    `生日：${pet.birthday || '未有'}`,
    `長期病：${pet.conditions.length ? pet.conditions.join('、') : '無'}`,
    `藥物：${meds || '無'}`,
    `過敏：${pet.allergies || '無'}`,
    `獸醫：${pet.vetName || '無'} ${pet.vetPhone || ''}`,
  ]
  if (knowledge) {
    lines.push('', '呢條係一般知識問題，唔係查日記。下面故意唔附帶便便、體重、呼吸、開支數字。禁止用呢類數字嚟答，亦唔好估。')
  } else {
    const breaths = recentValues(db, pet, 'breath', now, 14)
    const weights = recentValues(db, pet, 'weight', now, 60)
    const poo = sumRecords(db, pet, 'poo', 'month', now)
    const spend = expenseSum(db, pet, 'month', now)
    lines.push(
      breaths.length
        ? `近 14 日呼吸率：${breaths.map((row) => `${row.date} ${row.value}`).join('、')} 下／分鐘`
        : '近 14 日呼吸率：未有記錄',
      weights.length ? `體重記錄：${weights.map((row) => `${row.date} ${row.value}kg`).join('、')}` : '體重：未有記錄',
      `今個月（截至 ${formatDate(now)}）便便共 ${poo.total} 次（${poo.days} 日有記錄）`,
      `今個月開支共 HK$ ${spend.total}（${spend.count} 筆）`,
    )
  }
  return lines.join('\n')
}

interface GeminiPart {
  text?: string
  thought?: boolean
}

async function geminiFetch(apiKey: string, body: unknown, fetchImpl: typeof fetch, timeoutMs: number) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new GeminiError('network', 'AI 回應太慢，請一陣再試')
    throw new GeminiError('network', '網絡連接失敗，請檢查上網')
  } finally {
    clearTimeout(timer)
  }
}

function readGeminiText(data: { candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[] }) {
  return (data.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => part && part.thought !== true)
    .map((part) => part.text ?? '')
    .join('')
    .trim()
}

export async function askGemini(apiKey: string, system: string, question: string, fetchImpl: typeof fetch = fetch) {
  const response = await geminiFetch(apiKey, {
    system_instruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: question }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
  }, fetchImpl, 30000)
  const data = (await response.json().catch(() => ({}))) as {
    error?: { message?: string }
    candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]
  }
  if (!response.ok) {
    const message = data.error?.message ?? ''
    if (response.status === 400 || response.status === 403) throw new GeminiError('invalid-key', 'API key 無效或未開通')
    if (response.status === 429) throw new GeminiError('quota', '免費額度今日用完，可以改用示範助手')
    throw new GeminiError('unknown', message || `錯誤 ${response.status}`)
  }
  const text = readGeminiText(data)
  if (!text) throw new GeminiError('unknown', 'AI 冇回應，請再試一次')
  return text
}

export async function askGeminiImage(apiKey: string, prompt: string, base64: string, fetchImpl: typeof fetch = fetch) {
  const response = await geminiFetch(apiKey, {
    contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: 'image/jpeg', data: base64 } }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } },
  }, fetchImpl, 45000)
  const data = (await response.json().catch(() => ({}))) as {
    error?: { message?: string }
    candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]
  }
  if (!response.ok) {
    const message = data.error?.message ?? ''
    if (response.status === 400 || response.status === 403) throw new GeminiError('invalid-key', 'API key 無效或未開通')
    if (response.status === 429) throw new GeminiError('quota', '免費額度今日用完')
    throw new GeminiError('unknown', message || `錯誤 ${response.status}`)
  }
  const text = readGeminiText(data)
  if (!text) throw new GeminiError('unknown', 'AI 睇唔清張相，請再試一次，或者用文字講。')
  return text
}
