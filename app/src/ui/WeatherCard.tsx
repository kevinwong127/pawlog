import { useEffect, useState } from 'react'
import { fetchHongKongWeather, weatherDate, weatherTip, type WeatherReading } from '../lib/weather'

export function WeatherCard() {
  const [reading, setReading] = useState<WeatherReading | null>(null)
  useEffect(() => {
    let alive = true
    fetchHongKongWeather().then((next) => { if (alive) setReading(next) }).catch(() => undefined)
    return () => { alive = false }
  }, [])
  return (
    <section className="card weather" data-testid="weather-card">
      <p>{weatherTip(reading)}</p>
      <div className="weather-sun" aria-hidden="true">
        <strong>{reading ? `${reading.temp}°` : '—'}</strong>
        <span>{weatherDate()}</span>
      </div>
    </section>
  )
}
