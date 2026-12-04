import { addDays, formatDate, parseDateTime, startOfDay, uid } from './dates'
import { emptyDb, withoutDemo } from './storage'
import { isDemoPet, type DoseCheck, type PawDB, type Pet } from './types'

export const DEMO_PET_ID = 'pet-demo-mimmy'
export const DODO_PET_ID = 'pet-demo-dodo'
export type DemoKind = 'mimmy' | 'dodo'

export const MIMMY_TIPS = [
  '睡眠呼吸率高過 30 下／分鐘就記低，覆診帶俾獸醫睇',
  '薄血藥 ¼ 粒只係 08:00；利尿丸 ½ 粒 08:00 同 20:00，唔好自己停',
  '對青霉素過敏，診所開新藥要先講聲',
]

const BREATH = [
  [0, 34],
  [1, 38],
  [2, 33],
  [3, 36],
  [4, 40],
  [5, 42],
] as const

const POO_PEE = [
  [0, 0, 2, '正常', ''],
  [1, 1, 4, '正常', '多尿，利尿丸之後飲水多咗'],
  [2, 1, 2, '正常', ''],
  [3, 1, 3, '正常', '精神一般，冇張口呼吸'],
  [4, 1, 4, '大食', '熟睡時有時會郁手郁腳'],
  [5, 1, 3, '大食', ''],
] as const

function at(now: Date, dayOffset: number, time: string) {
  return parseDateTime(formatDate(addDays(startOfDay(now), -dayOffset)), time).toISOString()
}

export function createMimmyDemo(now = new Date()): PawDB {
  const day = (offset: number) => formatDate(addDays(startOfDay(now), -offset))
  const pet: Pet = {
    id: DEMO_PET_ID,
    name: 'Mimmy',
    species: 'cat',
    breed: '英國短毛貓',
    birthday: '2019-05-20',
    sex: 'female',
    emoji: '🐈',
    status: 'watch',
    demo: true,
    conditions: ['心臟病'],
    meds: [
      { id: 'med-demo-blood', name: '薄血藥（Clopidogrel）', dose: '¼ 粒', times: ['08:00'], morning: true, night: false, remind: true },
      { id: 'med-demo-diuretic', name: '利尿丸（Furosemide）', dose: '½ 粒', times: ['08:00', '20:00'], morning: true, night: true, remind: true },
    ],
    insurance: { provider: 'OneDegree', plan: '寵物 CEO 計劃', annualLimit: 50000, copayPct: 30 },
    neutered: true,
    colorMarkings: '藍灰色短毛、白手套',
    allergies: '青霉素類藥物',
    vetName: '城東獸醫診所',
    vetPhone: '2345 6789',
    chipNo: '985113004567890',
  }

  const db = emptyDb()
  db.pets = [pet]
  db.cases = [
    {
      id: 'case-demo-mimmy-heart',
      petId: pet.id,
      title: '心臟病跟進',
      condition: '心臟病',
      startDate: day(40),
      status: 'active',
    },
  ]
  db.vaccines = [
    { id: 'vx-demo-fvrcp', petId: pet.id, name: '貓三聯（FVRCP）', date: day(200), nextDue: formatDate(addDays(now, 120)) },
  ]
  db.funds = { [pet.id]: { target: 100000, saved: 21500 } }

  const weights: [number, number][] = [
    [2, 4.45],
    [9, 4.46],
    [16, 4.48],
    [23, 4.52],
    [30, 4.55],
    [37, 4.58],
    [44, 4.62],
  ]
  for (const [offset, value] of weights) {
    db.records.push({
      id: uid('w'),
      petId: pet.id,
      date: day(offset),
      time: '09:00',
      type: 'weight',
      value,
      unit: 'kg',
      note: '屋企磅',
    })
  }

  for (const [offset, value] of BREATH) {
    db.records.push({
      id: uid('br'),
      petId: pet.id,
      date: day(offset),
      time: '07:30',
      type: 'breath',
      value,
      unit: '下/分鐘',
      note: '睡眠',
    })
  }

  for (const [offset, poo, pee, appetite, note] of POO_PEE) {
    db.records.push(
      { id: uid('po'), petId: pet.id, date: day(offset), time: '10:00', type: 'poo', value: poo, unit: '次', note: '條狀・啡色' },
      { id: uid('pe'), petId: pet.id, date: day(offset), time: '21:00', type: 'pee', value: pee, unit: '次', note: '' },
      {
        id: uid('fd'),
        petId: pet.id,
        date: day(offset),
        time: '19:00',
        type: 'food',
        value: appetite === '大食' ? 120 : 90,
        unit: 'g',
        note: appetite,
      },
      { id: uid('wa'), petId: pet.id, date: day(offset), time: '13:00', type: 'water', value: 170 + offset * 8, unit: 'ml', note: '' },
    )
    if (note) db.records.push({ id: uid('nt'), petId: pet.id, date: day(offset), time: '22:00', type: 'note', note })
  }

  db.expenses.push(
    { id: uid('ex'), petId: pet.id, date: day(1), category: '醫療', amount: 1450, note: '心臟超聲波覆診' },
    { id: uid('ex'), petId: pet.id, date: day(2), category: '醫療', amount: 620, note: '薄血藥＋利尿丸（一個月份）' },
    { id: uid('ex'), petId: pet.id, date: day(3), category: '保險', amount: 349, note: 'OneDegree 月費' },
  )

  const checks: DoseCheck[] = []
  for (let offset = 1; offset <= 6; offset += 1) {
    const date = day(offset)
    const missMorning = offset === 3
    const lateNight = offset === 1
    if (!missMorning) {
      checks.push({
        id: `dose-demo-${date}-08:00`,
        petId: pet.id,
        date,
        time: '08:00',
        takenAt: at(now, offset, '08:06'),
        minutesOff: 6,
      })
      db.records.push({
        id: `log-demo-${date}-08:00`,
        petId: pet.id,
        date,
        time: '08:06',
        type: 'med',
        note: '早藥：薄血藥（Clopidogrel） ¼ 粒＋利尿丸（Furosemide） ½ 粒',
      })
    }
    checks.push({
      id: `dose-demo-${date}-20:00`,
      petId: pet.id,
      date,
      time: '20:00',
      takenAt: at(now, offset, lateNight ? '20:48' : '20:04'),
      minutesOff: lateNight ? 48 : 4,
    })
    db.records.push({
      id: `log-demo-${date}-20:00`,
      petId: pet.id,
      date,
      time: lateNight ? '20:48' : '20:04',
      type: 'med',
      note: '夜藥：利尿丸（Furosemide） ½ 粒',
    })
  }
  db.doseChecks = checks
  return db
}

export function createDodoDemo(now = new Date()): PawDB {
  const day = (offset: number) => formatDate(addDays(startOfDay(now), -offset))
  const pet: Pet = {
    id: DODO_PET_ID,
    name: '豆豆',
    species: 'dog',
    breed: '柴犬',
    birthday: '2023-04-12',
    sex: 'male',
    emoji: '🐕',
    status: 'healthy',
    demo: true,
    conditions: [],
    meds: [],
    neutered: true,
    colorMarkings: '赤色、捲尾',
    vetName: '城東獸醫診所',
    vetPhone: '2345 6789',
  }
  const db = emptyDb()
  db.pets = [pet]
  db.funds = { [pet.id]: { target: 10000, saved: 3200 } }
  db.foodStocks = { [pet.id]: { bagG: 15000, startDate: day(12), dailyG: 220 } }
  db.vaccines = [{ id: 'vx-demo-dodo', petId: pet.id, name: '狗八合一（DHPPiL）', date: day(340), nextDue: formatDate(addDays(now, 10)) }]
  const weights: [number, number][] = [[2, 8.8], [5, 8.6], [8, 8.4], [11, 8.5], [14, 8.3], [17, 8.2], [20, 8.1]]
  for (const [offset, value] of weights) {
    db.records.push(
      { id: uid('w'), petId: pet.id, date: day(offset), time: '08:30', type: 'weight', value, unit: 'kg', note: '' },
      { id: uid('wa'), petId: pet.id, date: day(offset), time: '12:00', type: 'water', value: 420 + offset * 5, unit: 'ml', note: '' },
      { id: uid('wk'), petId: pet.id, date: day(offset), time: '18:00', type: 'walk', value: 35 + (offset % 6) * 5, unit: '分鐘', note: '日常散步' },
      { id: uid('sl'), petId: pet.id, date: day(offset), time: '07:00', type: 'sleep', value: 9, unit: '小時', note: '晚間睡眠' },
    )
  }
  db.records.push(
    { id: uid('fd'), petId: pet.id, date: day(1), time: '08:15', type: 'food', value: 220, unit: 'g', note: '朝餐：食晒' },
    { id: uid('fd'), petId: pet.id, date: day(1), time: '19:02', type: 'food', value: 210, unit: 'g', note: '晚餐：食晒' },
    { id: uid('gr'), petId: pet.id, date: day(3), time: '21:12', type: 'groom', note: '洗澡' },
  )
  db.expenses.push(
    { id: uid('ex'), petId: pet.id, date: day(2), category: '糧食', amount: 328, note: '15kg 雞肉乾糧' },
    { id: uid('ex'), petId: pet.id, date: day(9), category: '美容', amount: 380, note: '沖涼剪甲' },
  )
  db.sessions = [
    { id: uid('tr'), petId: pet.id, date: day(2), week: 1, attempts: 10, successes: 7, note: '室內 2 米' },
  ]
  return db
}

export function installDemo(current: PawDB, kind: DemoKind = 'mimmy', now = new Date()): PawDB {
  if (current.pets.some((pet) => !isDemoPet(pet))) return current
  const demo = kind === 'dodo' ? createDodoDemo(now) : createMimmyDemo(now)
  const base = withoutDemo(current)
  return {
    ...base,
    pets: demo.pets,
    records: demo.records,
    expenses: demo.expenses,
    cases: demo.cases,
    aidQA: demo.aidQA,
    vaccines: demo.vaccines,
    doseChecks: demo.doseChecks,
    funds: demo.funds,
    foodStocks: demo.foodStocks,
    sessions: demo.sessions,
  }
}
