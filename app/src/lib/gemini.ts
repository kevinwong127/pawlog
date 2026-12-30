import { formatDate } from './dates'
import { isKnowledgeQuestion } from './intent'
import { doseGroups } from './meds'
import { SAFETY_RULES } from './safety'
import { expenseSum, recentValues, sumRecords } from './stats'
import type { ChatLine } from './chat'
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
  const asksRecord = /便便|屙|屎|尿尿|呼吸率|呼吸點|體重|磅|開支|使咗|幾多次|食緊|咩藥|藥物/.test(question)
  const knowledge = isKnowledgeQuestion(question) || !asksRecord
  const lines = [
    SAFETY_RULES,
    '最新一問先答。跟進只答呢一問，用上文明白講緊咩，唔好把上一則答案再貼一次，除非用家叫你重複。',
    '藥物、呼吸、體重、便便、開支嘅數字只可以引用檔案。上文講過但檔案冇嘅數，唔好照抄。',
    '用而家可以查到嘅可靠公開資料回答。答用家問嘅嘢，用香港廣東話、繁體中文。',
    '如果今次冇查到最新來源，唔好話答案已經核實。唔肯定就講明邊部分未核實。',
    '診所名、地址、電話同開放時間，只可以講今次查到嘅公開資料。查唔到就講未核實，唔好估。',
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
    if (error instanceof DOMException && error.name === 'AbortError') throw new GeminiError('network', '回應太慢，請一陣再試')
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

function conversationContents(history: ChatLine[], question: string) {
  const turns = [
    ...history.slice(-12).map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', text: turn.text.slice(0, 2000) })),
    { role: 'user', text: question },
  ]
  const contents: { role: string; parts: { text: string }[] }[] = []
  for (const turn of turns) {
    const last = contents[contents.length - 1]
    if (last && last.role === turn.role) last.parts[0].text += `\n${turn.text}`
    else contents.push({ role: turn.role, parts: [{ text: turn.text }] })
  }
  return contents
}

export async function askGemini(apiKey: string, system: string, question: string, fetchImpl: typeof fetch = fetch, history: ChatLine[] = []) {
  const response = await geminiFetch(apiKey, {
    system_instruction: { parts: [{ text: system }] },
    contents: conversationContents(history, question),
    generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
  }, fetchImpl, 30000)
  const data = (await response.json().catch(() => ({}))) as {
    error?: { message?: string }
    candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]
  }
  if (!response.ok) {
    if (response.status === 400 || response.status === 403) throw new GeminiError('invalid-key', '連線暫時用唔到')
    if (response.status === 429) throw new GeminiError('quota', '今日用量用完，請聽日再問')
    throw new GeminiError('unknown', '暫時連唔上')
  }
  const text = readGeminiText(data)
  if (!text) throw new GeminiError('unknown', '暫時冇回應，請再試一次')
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
    if (response.status === 400 || response.status === 403) throw new GeminiError('invalid-key', '連線暫時用唔到')
    if (response.status === 429) throw new GeminiError('quota', '今日用量用完')
    throw new GeminiError('unknown', '暫時連唔上')
  }
  const text = readGeminiText(data)
  if (!text) throw new GeminiError('unknown', '睇唔清張相，請再試一次，或者用文字講。')
  return text
}
