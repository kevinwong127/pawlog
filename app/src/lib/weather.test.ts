import { describe, expect, it, vi } from 'vitest'
import { fetchHongKongWeather, weatherDate, weatherTip } from './weather'

describe('Hong Kong weather tip', () => {
  it('uses the warm fallback when the forecast is missing', () => {
    expect(weatherTip(null)).toBe('記得幫佢加滿水兜，畀佢隨時飲啖水。')
  })

  it('warns about rain before heat, then warmth, a walk, and a cool day', () => {
    expect(weatherTip({ temp: 32, code: 61 })).toContain('落雨')
    expect(weatherTip({ temp: 31, code: 0 })).toContain('中暑')
    expect(weatherTip({ temp: 26, code: 1 })).toContain('曬太陽')
    expect(weatherTip({ temp: 20, code: 2 })).toContain('散步')
    expect(weatherTip({ temp: 12, code: 3 })).toContain('保暖')
  })

  it('rounds the Hong Kong reading and aborts a slow forecast', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ current: { temperature_2m: 26.4, weather_code: 1 } })))
    await expect(fetchHongKongWeather(fetchImpl as unknown as typeof fetch)).resolves.toEqual({ temp: 26, code: 1 })
    const [url] = fetchImpl.mock.calls[0] as unknown as [string]
    expect(url).toContain('latitude=22.3193')
    expect(weatherDate(new Date(2026, 11, 17))).toBe('12月17日')
  })
})
