import { daysSince } from './dates'

export interface Stock {
  bagG?: number
  startDate?: string
  dailyG?: number
}

export function foodDaysLeft(stock: Stock, now = new Date()) {
  if (!stock.dailyG || stock.dailyG <= 0 || !stock.startDate) return 0
  const elapsed = Math.max(0, daysSince(stock.startDate, now))
  return Math.max(0, Math.floor(((stock.bagG ?? 0) - elapsed * stock.dailyG) / stock.dailyG))
}

export const GROOM_CYCLES = [
  { name: '洗澡', icon: '🛁', cycle: 14 },
  { name: '修甲', icon: '💅', cycle: 21 },
  { name: '剪毛', icon: '✂️', cycle: 30 },
  { name: '刷牙', icon: '🪥', cycle: 7 },
  { name: '洗耳', icon: '👂', cycle: 7 },
]

export const DOG_VACCINES = ['狗八合一（DHPPiL）', '狂犬病疫苗', '鈎端螺旋體', '狗房咳（KC）']
export const CAT_VACCINES = ['貓三聯（FVRCP）', '狂犬病疫苗', '貓白血病（FeLV）', '貓四聯']

export const RECALL_WEEKS = [
  { week: 1, title: '建立連結', desc: '室內 2 米距離，哨聲一響即獎勵，每日 10 次' },
  { week: 2, title: '延長距離', desc: '拉遠到 5–8 米，加入輕微干擾（玩具、電視聲）' },
  { week: 3, title: '戶外實戰', desc: '僻靜公園長繩練習，哨聲＋手勢雙提示' },
  { week: 4, title: '穩定召回', desc: '高干擾環境都叫到返嚟，逐步減少零食' },
]

export function estimateClaim(bill: number, copayPct: number) {
  if (!(bill > 0)) return { payout: 0, selfPay: 0 }
  const payout = Math.round(bill * (1 - copayPct / 100))
  return { payout, selfPay: bill - payout }
}

export function toCsv(headers: string[], rows: string[][]) {
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`
  return `\uFEFF${[headers, ...rows].map((row) => row.map((cell) => escape(cell)).join(',')).join('\r\n')}`
}
