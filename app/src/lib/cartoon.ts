import { GeminiError } from './gemini'
import { resizeImage } from './photo'
import { drawTrialImage } from './trialModel'

/** Current Gemini image model. Text chat stays on gemini-3.8-flash. */
export const CARTOON_MODEL = 'gemini-3.1-flash-image'

const CALM = '暫時畫唔到卡通，先用你張相。'
const QUOTA = '今日畫得太多，先用你張相。'

export interface CartoonPose {
  id: string
  label: string
  pose: string
}

export interface CartoonScene {
  id: string
  label: string
  image: string
}

export interface PetCartoons {
  photoKey: string
  hero?: string
  status?: 'ready' | 'failed'
  scenes: CartoonScene[]
}

export function cartoonPoses(species: unknown): CartoonPose[] {
  if (species === 'dog') {
    return [
      { id: 'eat', label: '食飯', pose: 'eating from a bowl' },
      { id: 'nap', label: '瞇覺', pose: 'asleep, curled up' },
      { id: 'walk', label: '散步', pose: 'walking on a leash' },
      { id: 'bath', label: '沖涼', pose: 'just after a bath, a little damp and cheerful' },
    ]
  }
  if (species === 'cat') {
    return [
      { id: 'eat', label: '食飯', pose: 'eating from a bowl' },
      { id: 'nap', label: '瞇覺', pose: 'asleep, curled up' },
      { id: 'play', label: '玩耍', pose: 'playing with a ball of yarn' },
      { id: 'groom', label: '梳毛', pose: 'being gently brushed' },
    ]
  }
  return [
    { id: 'eat', label: '食飯', pose: 'eating calmly' },
    { id: 'nap', label: '瞇覺', pose: 'napping peacefully' },
    { id: 'play', label: '玩耍', pose: 'playing gently' },
    { id: 'rest', label: '休息', pose: 'resting quietly' },
  ]
}

export function cartoonKey(photo: string, species: unknown) {
  let hash = 5381
  for (let i = 0; i < photo.length; i += 17) hash = Math.imul(hash, 33) ^ photo.charCodeAt(i)
  hash = Math.imul(hash, 33) ^ photo.charCodeAt(photo.length - 1)
  return `${species ?? ''}:${photo.length}:${(hash >>> 0).toString(36)}`
}

export function readCartoons(value: unknown): PetCartoons | null {
  if (!value || typeof value !== 'object') return null
  const row = value as { photoKey?: unknown; hero?: unknown; status?: unknown; scenes?: unknown }
  if (typeof row.photoKey !== 'string' || !row.photoKey) return null
  const scenes = Array.isArray(row.scenes)
    ? row.scenes.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const scene = item as { id?: unknown; label?: unknown; image?: unknown }
        if (typeof scene.id !== 'string' || typeof scene.label !== 'string' || typeof scene.image !== 'string' || !scene.image.startsWith('data:image/')) return []
        return [{ id: scene.id, label: scene.label, image: scene.image }]
      })
    : []
  const hero = typeof row.hero === 'string' && row.hero.startsWith('data:image/') ? row.hero : undefined
  return {
    photoKey: row.photoKey,
    hero,
    status: row.status === 'failed' || row.status === 'ready' ? row.status : undefined,
    scenes,
  }
}

export function cartoonsReady(value: unknown, photo: string, species: unknown) {
  const saved = readCartoons(value)
  if (!saved || saved.photoKey !== cartoonKey(photo, species) || !saved.hero) return null
  return saved.scenes.length > 0 ? saved : null
}

export function cartoonFailed(value: unknown, photo: string, species: unknown) {
  const saved = readCartoons(value)
  return Boolean(saved && saved.photoKey === cartoonKey(photo, species) && saved.status === 'failed' && !cartoonsReady(value, photo, species))
}

export function cartoonNote(error: unknown) {
  return error instanceof GeminiError && error.kind === 'quota' ? QUOTA : CALM
}

function photoParts(photo: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/.exec(photo.trim())
  if (!match) return null
  return { mime: match[1], data: match[2].replace(/\s/g, '') }
}

function illustrationPrompt(pose: string | null) {
  const action = pose
    ? `Show the whole pet, ${pose}.`
    : 'Portrait of the head and shoulders, facing forward, centered.'
  return [
    'Draw this exact animal from the attached photo as a soft watercolor storybook illustration on warm cream paper.',
    'Keep its species, coat colors, markings, face shape, ears, and eyes so it is recognisable as the same pet, not a generic breed drawing.',
    action,
    'No text, no watermark, no collage, and no photo border.',
  ].join(' ')
}

interface ImagePart {
  text?: string
  thought?: boolean
  inlineData?: { mimeType?: string; data?: string }
  inline_data?: { mime_type?: string; mimeType?: string; data?: string }
}

function readImage(data: { candidates?: { content?: { parts?: ImagePart[] } }[] }) {
  for (const part of data.candidates?.[0]?.content?.parts ?? []) {
    if (!part || part.thought === true) continue
    const inline = part.inlineData ?? part.inline_data
    if (!inline?.data) continue
    const mime = part.inlineData?.mimeType ?? part.inline_data?.mimeType ?? part.inline_data?.mime_type ?? 'image/png'
    return `data:${mime};base64,${inline.data}`
  }
  return ''
}

async function drawOne(apiKey: string, photo: { mime: string; data: string }, pose: string | null, aspect: string, fetchImpl: typeof fetch) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${CARTOON_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 40000)
  let response: Response
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: illustrationPrompt(pose) },
            { inline_data: { mime_type: photo.mime, data: photo.data } },
          ],
        }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: { aspectRatio: aspect },
        },
      }),
    })
  } catch {
    throw new GeminiError('network', CALM)
  } finally {
    clearTimeout(timer)
  }
  const data = (await response.json().catch(() => ({}))) as { candidates?: { content?: { parts?: ImagePart[] } }[] }
  if (!response.ok) {
    if (response.status === 400 || response.status === 403) throw new GeminiError('invalid-key', CALM)
    if (response.status === 429) throw new GeminiError('quota', QUOTA)
    throw new GeminiError('unknown', CALM)
  }
  const image = readImage(data)
  if (!image) throw new GeminiError('unknown', CALM)
  return image
}

async function drawPose(apiKey: string, parts: { mime: string; data: string }, pose: string | null, aspect: string, fetchImpl: typeof fetch) {
  if (apiKey) return drawOne(apiKey, parts, pose, aspect, fetchImpl)
  return drawTrialImage(illustrationPrompt(pose), parts.mime, parts.data, aspect, fetchImpl)
}

export async function drawPetCartoons(apiKey: string, photo: string, species: unknown, fetchImpl: typeof fetch = fetch) {
  const parts = photoParts(photo)
  if (!parts) throw new GeminiError('unknown', CALM)
  const poses = cartoonPoses(species)
  const hero = await drawPose(apiKey, parts, null, '4:3', fetchImpl)
  const scenes: CartoonScene[] = []
  for (const pose of poses) {
    try {
      const image = await drawPose(apiKey, parts, pose.pose, '1:1', fetchImpl)
      scenes.push({ id: pose.id, label: pose.label, image })
    } catch (error) {
      if (error instanceof GeminiError && (error.kind === 'invalid-key' || error.kind === 'quota')) throw error
    }
  }
  if (scenes.length === 0) throw new GeminiError('unknown', CALM)
  return { photoKey: cartoonKey(photo, species), hero, scenes, status: 'ready' as const }
}

export async function shrinkCartoon(dataUrl: string) {
  try {
    const blob = await fetch(dataUrl).then((response) => response.blob())
    const jpeg = await resizeImage(blob, 480, 0.72)
    return jpeg ? `data:image/jpeg;base64,${jpeg}` : dataUrl
  } catch {
    return dataUrl
  }
}
