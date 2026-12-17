export interface WeatherReading {
  temp: number
  code: number
}

const FORECAST = 'https://api.open-meteo.com/v1/forecast?latitude=22.3193&longitude=114.1694&current=temperature_2m,weather_code'

export function weatherTip(reading: WeatherReading | null) {
  if (!reading) return '記得幫佢加滿水兜，畀佢隨時飲啖水。'
  const { temp, code } = reading
  if (code >= 51) return '落雨喇，唔好出太耐，返嚟抹乾佢腳掌，小心皮膚病。'
  if (temp >= 30) return `今日 ${temp}° 好熱，毛孩易中暑：加多啲水、避免中午散步、地上燙腳要小心。`
  if (temp >= 24) return `今日 ${temp}° 溫暖，毛孩最鍾意曬太陽，記得幫我加滿水兜，畀佢隨時飲啖水。`
  if (temp >= 18) return `今日 ${temp}° 舒服，最啱帶佢出去散步放電。`
  return `今日 ${temp}° 凍啲，短毛同老貓老狗要加件衫保暖。`
}

export function weatherDate(now = new Date()) {
  return `${now.getMonth() + 1}月${now.getDate()}日`
}

export async function fetchHongKongWeather(fetchImpl: typeof fetch = fetch, timeoutMs = 6000): Promise<WeatherReading> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchImpl(FORECAST, { signal: controller.signal })
    const data = await response.json() as { current?: { temperature_2m?: unknown; weather_code?: unknown } }
    const temp = data.current?.temperature_2m
    const code = data.current?.weather_code
    if (typeof temp !== 'number' || typeof code !== 'number') throw new Error('bad data')
    return { temp: Math.round(temp), code }
  } finally {
    clearTimeout(timer)
  }
}
