export function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function formatDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function formatTime(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function addDays(d: Date, days: number) {
  const next = new Date(d)
  next.setDate(next.getDate() + days)
  return next
}

export function parseDateTime(date: string, time: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  return new Date(year, (month || 1) - 1, day || 1, hour || 0, minute || 0, 0, 0)
}

export function ageLabel(birthday: string | undefined, now = new Date()) {
  if (!birthday) return ''
  const born = parseDateTime(birthday, '00:00')
  if (Number.isNaN(born.getTime())) return ''
  let months = (now.getFullYear() - born.getFullYear()) * 12 + (now.getMonth() - born.getMonth())
  if (now.getDate() < born.getDate()) months -= 1
  if (months < 0) return ''
  const years = Math.floor(months / 12)
  const rest = months % 12
  return years > 0 ? `${years} 歲 ${rest} 個月` : `${rest} 個月大`
}

export type Period = 'today' | 'week' | 'month'

export function inPeriod(date: string, period: Period, now: Date) {
  if (period === 'today') return date === formatDate(now)
  if (period === 'week') {
    const start = formatDate(addDays(startOfDay(now), -6))
    const end = formatDate(now)
    return date >= start && date <= end
  }
  const [year, month] = date.split('-').map(Number)
  return year === now.getFullYear() && month === now.getMonth() + 1
}

export function periodLabel(period: Period) {
  if (period === 'today') return '今日'
  if (period === 'week') return '近 7 日'
  return '今個月'
}

export function uid(prefix = '') {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

/** Calendar days from `date` to `now`. Future dates are negative. */
export function daysSince(date: string, now = new Date()) {
  const then = parseDateTime(date, '12:00')
  const today = parseDateTime(formatDate(now), '12:00')
  return Math.round((today.getTime() - then.getTime()) / 86400000)
}

export function daysUntil(date: string, now = new Date()) {
  return -daysSince(date, now)
}
