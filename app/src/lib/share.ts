import { ageLabel, formatDate } from './dates'
import { doseGroups } from './meds'
import type { PawDB, Pet } from './types'
import { speciesMeta } from './types'

export interface Snapshot {
  t: 'vet' | 'sitter'
  v: 1
  created: string
  pet: Record<string, unknown>
  latestWeight?: number
  weights?: { d: string; w: number }[]
  rows?: { date: string; morningMed: string; nightMed: string; breath: string; pooPee: string; food: string; notes: string }[]
  monthMedical?: number
  phone?: string
  sitterNote?: string
  mealNote?: string
}

function bytesToB64(bytes: Uint8Array) {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function b64ToBytes(value: string) {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/')
  const raw = atob(padded)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

async function deflate(text: string) {
  const stream = new CompressionStream('deflate-raw')
  const compressed = new Blob([text]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(compressed).arrayBuffer())
}

async function inflate(bytes: Uint8Array) {
  const stream = new DecompressionStream('deflate-raw')
  const plain = new Blob([bytes.buffer as ArrayBuffer]).stream().pipeThrough(stream)
  return new Response(plain).text()
}

export async function encodeShare(snapshot: Snapshot) {
  const json = JSON.stringify(snapshot)
  const origin = `${location.origin}${location.pathname}`
  if (typeof CompressionStream !== 'undefined') {
    const packed = await deflate(json)
    return `${origin}#s=v1.${bytesToB64(packed)}`
  }
  return `${origin}#s=u1.${bytesToB64(new TextEncoder().encode(json))}`
}

export async function decodeShare(hash: string): Promise<Snapshot | null> {
  try {
    let json = ''
    if (hash.startsWith('#s=v1.')) json = await inflate(b64ToBytes(hash.slice(6)))
    else if (hash.startsWith('#s=u1.')) json = new TextDecoder().decode(b64ToBytes(hash.slice(6)))
    else return null
    const parsed = JSON.parse(json) as Snapshot
    return parsed && parsed.pet ? parsed : null
  } catch {
    return null
  }
}

export function monitorRows(pet: Pet, db: PawDB, now = new Date(), days = 14) {
  const start = new Date(now)
  start.setDate(start.getDate() - (days - 1))
  const from = formatDate(start)
  const grouped = new Map<string, PawDB['records']>()
  for (const row of db.records) {
    if (row.petId !== pet.id || row.date < from || row.date > formatDate(now)) continue
    grouped.set(row.date, [...(grouped.get(row.date) ?? []), row])
  }
  return [...grouped.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, rows]) => {
    const meds = rows.filter((row) => row.type === 'med')
    const breath = rows.filter((row) => row.type === 'breath')
    const poo = rows.find((row) => row.type === 'poo')
    const pee = rows.find((row) => row.type === 'pee')
    const food = rows.filter((row) => row.type === 'food')
    const notes = rows.filter((row) => row.type === 'note')
    return {
      date,
      morningMed: meds.some((row) => (row.note ?? '').startsWith('早藥')) ? '✓' : '—',
      nightMed: meds.some((row) => (row.note ?? '').startsWith('夜藥')) ? '✓' : '—',
      breath: breath.length ? breath.map((row) => `${row.value}下`).join('／') : '—',
      pooPee: `${poo?.value ?? 0}/${pee?.value ?? 0}`,
      food: food.length ? food.map((row) => row.note || `${row.value ?? ''}g`).join('、') : '—',
      notes: notes.map((row) => row.note).filter(Boolean).join('；'),
    }
  })
}

export function buildVetSnapshot(pet: Pet, db: PawDB, now = new Date()): Snapshot {
  const weights = db.records
    .filter((row) => row.petId === pet.id && row.type === 'weight' && typeof row.value === 'number')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-10)
    .map((row) => ({ d: row.date.slice(5), w: row.value ?? 0 }))
  const month = formatDate(now).slice(0, 7)
  const monthMedical = db.expenses.filter((row) => row.petId === pet.id && row.date.startsWith(month) && row.category === '醫療').reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  return {
    t: 'vet',
    v: 1,
    created: formatDate(now),
    pet: petSummary(pet, now),
    latestWeight: weights.at(-1)?.w,
    weights,
    rows: monitorRows(pet, db, now),
    monthMedical,
  }
}

export function buildSitterSnapshot(pet: Pet, db: PawDB, phone: string, note: string, now = new Date()): Snapshot {
  const base = buildVetSnapshot(pet, db, now)
  const stock = db.foodStocks[pet.id] as { bagG?: number; startDate?: string; dailyG?: number } | undefined
  let mealNote = '按平時份量餵'
  if (stock && stock.dailyG && stock.dailyG > 0 && stock.startDate) {
    const elapsed = Math.max(0, Math.floor((now.getTime() - new Date(stock.startDate).getTime()) / 86400000))
    const left = Math.max(0, Math.floor(((stock.bagG ?? 0) - elapsed * stock.dailyG) / stock.dailyG))
    mealNote = `每日 ${stock.dailyG}g（糧倉仲有大約 ${left} 日份）`
  }
  return { ...base, t: 'sitter', phone, sitterNote: note, mealNote, weights: undefined, monthMedical: undefined }
}

function petSummary(pet: Pet, now: Date) {
  return {
    name: pet.name,
    emoji: pet.emoji,
    species: speciesMeta(String(pet.species)).label,
    breed: pet.breed,
    sex: pet.sex,
    ageText: ageLabel(pet.birthday, now),
    conditions: pet.conditions,
    meds: doseGroups(pet.meds).flatMap((group) => group.meds.map((med) => ({ name: med.name, dose: med.dose, time: group.time }))),
    chipNo: pet.chipNo,
    licenseNo: pet.licenseNo,
    photo: pet.photo,
    neutered: pet.neutered,
    colorMarkings: pet.colorMarkings,
    allergies: pet.allergies,
    vetName: pet.vetName,
    vetPhone: pet.vetPhone,
  }
}

export function referralLetter(snapshot: Snapshot) {
  const pet = snapshot.pet
  const meds = Array.isArray(pet.meds) ? (pet.meds as { name?: string; dose?: string; time?: string }[]).map((med) => `${med.name ?? ''} ${med.dose ?? ''} ${med.time ?? ''}`.trim()).join('; ') : 'None on record'
  const weights = (snapshot.weights ?? []).map((point) => `${point.d} ${point.w} kg`).join(', ')
  return [
    'Veterinary Referral Letter',
    '',
    'Dear Veterinarian,',
    '',
    'Please find below the home monitoring summary of my pet, recorded daily via PawLog. I hope this helps your assessment. This letter is owner-recorded information and is not a diagnosis.',
    '',
    `Patient: ${pet.name} — ${pet.species ?? ''}, ${pet.breed ?? ''}, ${pet.ageText ?? ''}, ${pet.sex ?? ''}`,
    `Known conditions: ${Array.isArray(pet.conditions) && pet.conditions.length ? (pet.conditions as string[]).join(', ') : 'None on record'}`,
    `Spayed / Neutered: ${pet.neutered ? 'Yes' : 'No'}`,
    `Allergies: ${pet.allergies || 'None recorded'}`,
    `Current medication: ${meds || 'None recorded'}`,
    `Recent weights: ${weights || 'None recorded'}`,
    `Chip: ${pet.chipNo || '—'}`,
    '',
    'Home log (recent):',
    ...(snapshot.rows ?? []).slice(0, 14).map((row) => `${row.date}: AM med ${row.morningMed}, PM med ${row.nightMed}, resp ${row.breath}, stool/urine ${row.pooPee}, food ${row.food}${row.notes ? `, notes ${row.notes}` : ''}`),
    '',
    'Thank you.',
  ].join('\n')
}

export function chineseReport(snapshot: Snapshot) {
  const pet = snapshot.pet
  const lines = [
    `智絆 PawLog 獸醫摘要　${snapshot.created}`,
    `${pet.name}　${pet.breed ?? ''}　${pet.ageText ?? ''}`,
    `長期病：${Array.isArray(pet.conditions) && pet.conditions.length ? (pet.conditions as string[]).join('、') : '冇'}`,
    `過敏：${pet.allergies || '冇記錄'}`,
    `藥物：${Array.isArray(pet.meds) ? (pet.meds as { name?: string; dose?: string; time?: string }[]).map((med) => `${med.time ?? ''} ${med.name ?? ''} ${med.dose ?? ''}`).join('；') : '冇'}`,
    snapshot.latestWeight ? `最新體重：${snapshot.latestWeight} kg` : '未有體重',
    '',
    '近日記錄：',
    ...(snapshot.rows ?? []).map((row) => `${row.date}　早藥${row.morningMed}　夜藥${row.nightMed}　呼吸${row.breath}　便尿${row.pooPee}　食${row.food}${row.notes ? `　${row.notes}` : ''}`),
    '',
    '呢份係屋企紀錄，唔係診斷。',
  ]
  return lines.join('\n')
}
