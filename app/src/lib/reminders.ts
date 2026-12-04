import { daysSince, daysUntil, formatDate } from './dates'
import { foodDaysLeft } from './pantry'
import type { PawDB, Pet } from './types'

export function smartReminders(pet: Pet, db: PawDB, now = new Date()) {
  const today = formatDate(now)
  const mine = db.records.filter((row) => row.petId === pet.id)
  const todayRows = mine.filter((row) => row.date === today)
  const notes: string[] = []
  if (pet.meds.length === 0) {
    const lastMed = mine.filter((row) => row.type === 'med').sort((a, b) => b.date.localeCompare(a.date))[0]
    if (lastMed && daysSince(lastMed.date, now) >= 28) notes.push(`💊 距離上次驅蟲／用藥已 ${daysSince(lastMed.date, now)} 日，記得同獸醫確認`)
  }
  if (!todayRows.some((row) => row.type === 'weight')) notes.push('⚖️ 今日未記體重，順手磅一磅')
  if (pet.conditions.includes('心臟病') && !todayRows.some((row) => row.type === 'breath')) notes.push('🫁 心臟病加護：今日未量睡眠呼吸')
  const stock = db.foodStocks[pet.id] as { bagG?: number; startDate?: string; dailyG?: number } | undefined
  if (stock?.dailyG && stock.startDate) {
    const left = foodDaysLeft(stock, now)
    if (left <= 3) notes.push(`🌾 糧倉告急：仲夠食 ${left} 日，今日要買糧！`)
    else if (left <= 10) notes.push(`🌾 袋糧仲夠食 ${left} 日，記得買糧`)
  }
  const groomDue = ['洗澡', '修甲', '刷牙'].some((name) => {
    const last = mine.filter((row) => row.type === 'groom' && (row.note ?? '').includes(name)).sort((a, b) => b.date.localeCompare(a.date))[0]
    if (!last) return false
    const cycle = name === '洗澡' ? 14 : name === '修甲' ? 21 : 7
    return daysSince(last.date, now) >= cycle
  })
  if (groomDue) notes.push('🛁 有護理到期喇，去「生活」頁睇睇')
  const vaccine = db.vaccines
    .filter((row) => row.petId === pet.id && row.nextDue)
    .map((row) => ({ row, days: daysUntil(String(row.nextDue), now) }))
    .filter((row) => row.days <= 14)
    .sort((a, b) => a.days - b.days)[0]
  if (vaccine) {
    const when = vaccine.days < 0 ? '已過期' : vaccine.days === 0 ? '今日到期' : `仲有 ${vaccine.days} 日到期`
    notes.push(`💉 ${vaccine.row.name}${when}，約時間打針`)
  }
  const trained = db.sessions.some((row) => {
    const session = row as { petId?: string; date?: string }
    return session.petId === pet.id && session.date === today
  })
  if (!trained && pet.species === 'dog') notes.push('🎯 今日未做召回訓練，5 分鐘搞掂')
  return notes
}

export function missedMeals(pet: Pet, db: PawDB) {
  const meals = db.records
    .filter((row) => row.petId === pet.id && row.type === 'food' && /^(朝餐|晚餐)/.test(row.note ?? ''))
    .sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))
    .slice(0, 2)
  return meals.length === 2 && meals.every((row) => (row.note ?? '').includes('唔食'))
}
