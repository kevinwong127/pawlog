import { describe, expect, it, vi } from 'vitest'
import { cartoonFailed, cartoonKey, cartoonNote, cartoonPoses, cartoonsReady, CARTOON_MODEL, drawPetCartoons, readCartoons } from './cartoon'
import { GeminiError } from './gemini'
import { loadDb, saveDb, type Kv } from './storage'
import { DB_KEY } from './types'

const PHOTO = 'data:image/jpeg;base64,abc123'

function imageResponse(data = 'aaaa') {
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: 'skip' }, { thought: true, inlineData: { mimeType: 'image/png', data: 'thought' } }, { inlineData: { mimeType: 'image/png', data } }] } }],
  }), { status: 200 })
}

function memoryKv(initial: Record<string, string> = {}): Kv & { dump: Record<string, string> } {
  const dump = { ...initial }
  return {
    dump,
    getItem: (key) => (key in dump ? dump[key] : null),
    setItem: (key, value) => { dump[key] = value },
    removeItem: (key) => { delete dump[key] },
  }
}

describe('own pet cartoons', () => {
  it('picks everyday poses for a dog, a cat, and any other species', () => {
    expect(cartoonPoses('dog').map((pose) => pose.label)).toEqual(['食飯', '瞇覺', '散步', '沖涼'])
    expect(cartoonPoses('cat').map((pose) => pose.label)).toEqual(['食飯', '瞇覺', '玩耍', '梳毛'])
    expect(cartoonPoses('rabbit').map((pose) => pose.label)).toEqual(['食飯', '瞇覺', '玩耍', '休息'])
    expect(cartoonPoses('bird').map((pose) => pose.label)).toEqual(['食飯', '瞇覺', '玩耍', '休息'])
  })

  it('sends only the photo and the drawing instructions', async () => {
    const fetchImpl = vi.fn(async () => imageResponse())
    const drawn = await drawPetCartoons('user-supplied-key', PHOTO, 'dog', fetchImpl as unknown as typeof fetch)
    expect(drawn.hero).toBe('data:image/png;base64,aaaa')
    expect(drawn.scenes.map((scene) => scene.label)).toEqual(['食飯', '瞇覺', '散步', '沖涼'])
    expect(drawn.photoKey).toBe(cartoonKey(PHOTO, 'dog'))
    expect(fetchImpl).toHaveBeenCalledTimes(5)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain(CARTOON_MODEL)
    expect(url).toContain('key=user-supplied-key')
    expect(url).not.toMatch(/AIza/)
    const body = JSON.parse(String(init.body)) as { contents: { parts: { text?: string; inline_data?: { data?: string } }[] }[] }
    const text = body.contents[0].parts[0].text ?? ''
    expect(text).toContain('exact animal')
    expect(text).not.toMatch(/心臟病|便便|HK\$|apiKey|gemini/i)
    expect(body.contents[0].parts[1].inline_data?.data).toBe('abc123')
    expect(JSON.stringify(body)).not.toMatch(/AIza|pawlog-db|藥物/)
    expect(body.contents[0].parts).toHaveLength(2)
  })

  it('reads a snake_case image and ignores a thought image', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ thought: true, inline_data: { mime_type: 'image/png', data: 'nope' } }, { inline_data: { mime_type: 'image/jpeg', data: 'yes' } }] } }],
    }), { status: 200 }))
    const drawn = await drawPetCartoons('user-supplied-key', PHOTO, 'cat', fetchImpl as unknown as typeof fetch)
    expect(drawn.hero).toBe('data:image/jpeg;base64,yes')
    expect(drawn.scenes).toHaveLength(4)
  })

  it('keeps the scenes that succeeded when one pose fails', async () => {
    let n = 0
    const fetchImpl = vi.fn(async () => {
      n += 1
      if (n === 3) return new Response('{}', { status: 500 })
      return imageResponse(`img${n}`)
    })
    const drawn = await drawPetCartoons('user-supplied-key', PHOTO, 'dog', fetchImpl as unknown as typeof fetch)
    expect(drawn.scenes.map((scene) => scene.id)).toEqual(['eat', 'walk', 'bath'])
  })

  it('stops on a rejected connection without describing the service', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'API key not valid. gemini-3.1-flash-image' } }), { status: 400 }))
    await expect(drawPetCartoons('user-supplied-key', PHOTO, 'dog', fetchImpl as unknown as typeof fetch)).rejects.toBeInstanceOf(GeminiError)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    try {
      await drawPetCartoons('user-supplied-key', PHOTO, 'dog', fetchImpl as unknown as typeof fetch)
    } catch (error) {
      expect(cartoonNote(error)).toBe('暫時畫唔到卡通，先用你張相。')
      expect(cartoonNote(error)).not.toMatch(/gemini|api key|API key/i)
    }
  })

  it('keeps cartoons and unknown fields in the on-device store', () => {
    const kv = memoryKv({
      [DB_KEY]: JSON.stringify({
        pets: [{
          id: 'pet-real',
          name: '豆豆',
          species: 'dog',
          conditions: [],
          meds: [],
          photo: PHOTO,
          customNote: 'keep',
          cartoons: { photoKey: cartoonKey(PHOTO, 'dog'), hero: 'data:image/png;base64,hero', scenes: [{ id: 'eat', label: '食飯', image: 'data:image/png;base64,eat' }], status: 'ready' },
        }],
        records: [],
        customFlag: true,
      }),
    })
    const loaded = loadDb(kv)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.db.pets[0].customNote).toBe('keep')
    expect(loaded.db.customFlag).toBe(true)
    expect(cartoonsReady(loaded.db.pets[0].cartoons, PHOTO, 'dog')?.hero).toBe('data:image/png;base64,hero')
    saveDb(kv, loaded.db)
    const again = loadDb(kv)
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.db.pets[0].customNote).toBe('keep')
    expect(readCartoons(again.db.pets[0].cartoons)?.scenes[0].label).toBe('食飯')
  })

  it('does not treat a failed drawing or a new photo as ready', () => {
    const failed = { photoKey: cartoonKey(PHOTO, 'dog'), status: 'failed' as const, scenes: [] }
    expect(cartoonsReady(failed, PHOTO, 'dog')).toBeNull()
    expect(cartoonFailed(failed, PHOTO, 'dog')).toBe(true)
    expect(cartoonFailed(failed, 'data:image/jpeg;base64,zzz', 'dog')).toBe(false)
    expect(readCartoons({ photoKey: 'x', scenes: [{ id: 'eat', label: '食飯', image: 'not-a-data-url' }] })?.scenes).toEqual([])
  })

  it('leaves an unparsable store untouched', () => {
    const kv = memoryKv({ [DB_KEY]: '{oops' })
    const loaded = loadDb(kv)
    expect(loaded.ok).toBe(false)
    expect(kv.dump[DB_KEY]).toBe('{oops')
  })
})
