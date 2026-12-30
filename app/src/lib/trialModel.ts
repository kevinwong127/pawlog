import { firebaseConfig, appCheckSiteKey } from '../admin/firebaseConfig'
import { GeminiError } from './gemini'

const TEXT_MODEL = 'gemini-2.5-flash'
const IMAGE_MODEL = 'gemini-2.5-flash-image'

export const LIVE_ANSWER_UNAVAILABLE = '而家未能取得最新答案。請一陣再試。呢條唔會用預先寫好嘅答案代替。'

function modelUrl(model: string) {
  return `https://firebasevertexai.googleapis.com/v1beta/projects/${firebaseConfig.projectId}/locations/us-central1/publishers/google/models/${model}:generateContent`
}

async function appCheckToken(): Promise<string> {
  const siteKey = appCheckSiteKey.trim()
  if (!siteKey || typeof window === 'undefined') return ''
  const existing = (window as Window & { grecaptcha?: { enterprise?: { ready: (cb: () => void) => void; execute: (key: string, opts: { action: string }) => Promise<string> } } }).grecaptcha
  if (!existing?.enterprise) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(siteKey)}`
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('check'))
      document.head.appendChild(script)
    })
  }
  const enterprise = (window as Window & { grecaptcha?: { enterprise?: { ready: (cb: () => void) => void; execute: (key: string, opts: { action: string }) => Promise<string> } } }).grecaptcha?.enterprise
  if (!enterprise) return ''
  const actionToken = await new Promise<string>((resolve, reject) => {
    enterprise.ready(() => {
      enterprise.execute(siteKey, { action: 'model' }).then(resolve).catch(reject)
    })
  })
  const exchanged = await fetch(`https://content-firebaseappcheck.googleapis.com/v1/projects/${firebaseConfig.projectId}/apps/${firebaseConfig.appId}:exchangeRecaptchaEnterpriseToken?key=${encodeURIComponent(firebaseConfig.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recaptcha_enterprise_token: actionToken }),
  })
  if (!exchanged.ok) return ''
  const data = await exchanged.json() as { token?: string }
  return data.token ?? ''
}

async function generate(model: string, body: unknown, timeoutMs: number, fetchImpl: typeof fetch = fetch) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-goog-api-key': firebaseConfig.apiKey,
  }
  try {
    const check = await appCheckToken()
    if (check) headers['X-Firebase-AppCheck'] = check
  } catch {
    // A missing check token is reported by the model service itself.
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(modelUrl(model), {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify(body),
    })
  } catch {
    throw new GeminiError('network', LIVE_ANSWER_UNAVAILABLE)
  } finally {
    clearTimeout(timer)
  }
}

function readText(data: { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] }) {
  return (data.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => part && part.thought !== true)
    .map((part) => part.text ?? '')
    .join('')
    .trim()
}

function readImage(data: { candidates?: { content?: { parts?: { thought?: boolean; inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } }[] } }[] }) {
  for (const part of data.candidates?.[0]?.content?.parts ?? []) {
    if (!part || part.thought) continue
    const inline = part.inlineData ?? part.inline_data
    if (!inline?.data) continue
    const mime = part.inlineData?.mimeType ?? part.inline_data?.mime_type ?? 'image/png'
    return `data:${mime};base64,${inline.data}`
  }
  return ''
}

function sourceLines(data: { candidates?: { groundingMetadata?: { groundingChunks?: { web?: { title?: string; uri?: string } }[] } }[] }) {
  const chunks = data.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []
  const lines = chunks
    .map((chunk) => {
      const title = chunk.web?.title?.trim()
      const uri = chunk.web?.uri?.trim()
      if (title && uri) return `${title} ${uri}`
      return title || uri || ''
    })
    .filter(Boolean)
  return [...new Set(lines)].slice(0, 5)
}

function fail(status: number) {
  if (status === 429) throw new GeminiError('quota', '今日用量用完，請聽日再問')
  throw new GeminiError('unknown', LIVE_ANSWER_UNAVAILABLE)
}

function textBody(system: string, question: string, history: { role: string; text: string }[], grounded: boolean) {
  const contents = [
    ...history.slice(-12).map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.text.slice(0, 2000) }] })),
    { role: 'user', parts: [{ text: question }] },
  ]
  return {
    system_instruction: { parts: [{ text: system }] },
    contents,
    generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
    ...(grounded ? { tools: [{ googleSearch: {} }] } : {}),
  }
}

function groundingRejected(status: number, message: string) {
  return status === 400 && /googleSearch|google_search|tool|ground/i.test(message)
}

export async function askTrialText(system: string, question: string, history: { role: string; text: string }[] = [], fetchImpl: typeof fetch = fetch) {
  let grounded = true
  let response = await generate(TEXT_MODEL, textBody(system, question, history, true), 30000, fetchImpl)
  let data = await response.json().catch(() => ({})) as {
    error?: { message?: string }
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; groundingMetadata?: { groundingChunks?: { web?: { title?: string; uri?: string } }[] } }[]
  }
  if (!response.ok && groundingRejected(response.status, data.error?.message ?? '')) {
    grounded = false
    response = await generate(TEXT_MODEL, textBody(system, question, history, false), 30000, fetchImpl)
    data = await response.json().catch(() => ({})) as typeof data
  }
  if (!response.ok) fail(response.status)
  const text = readText(data)
  if (!text) throw new GeminiError('unknown', '暫時冇回應，請再試一次')
  const sources = grounded ? sourceLines(data) : []
  if (sources.length) return `${text}\n\n參考來源：\n${sources.join('\n')}`
  if (!grounded) return `${text}\n\n今次未能用最新網上資料核對，以上未當已核實。`
  return text
}

export async function askTrialPhoto(prompt: string, base64: string, fetchImpl: typeof fetch = fetch) {
  const response = await generate(TEXT_MODEL, {
    contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: base64 } }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
  }, 45000, fetchImpl)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) fail(response.status)
  const text = readText(data)
  if (!text) throw new GeminiError('unknown', '睇唔清張相，請再試一次，或者用文字講。')
  return text
}

export async function drawTrialImage(prompt: string, mime: string, base64: string, aspect: string, fetchImpl: typeof fetch = fetch) {
  const response = await generate(IMAGE_MODEL, {
    contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }] }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: aspect } },
  }, 40000, fetchImpl)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) fail(response.status)
  const image = readImage(data)
  if (!image) throw new GeminiError('unknown', '暫時畫唔到卡通，先用你張相。')
  return image
}
