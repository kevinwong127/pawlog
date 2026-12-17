export type Species = 'dog' | 'cat' | 'rabbit' | 'bird' | 'reptile' | 'other'

export interface Med {
  id: string
  name: string
  dose?: string
  morning?: boolean
  night?: boolean
  times?: string[]
  remind?: boolean
}

export interface Pet {
  id: string
  name: string
  species: Species | string
  breed?: string
  birthday?: string
  sex?: 'male' | 'female' | string
  emoji?: string
  status?: string
  conditions: string[]
  meds: Med[]
  neutered?: boolean
  neuterDate?: string
  licenseNo?: string
  photo?: string
  /** Drawings of this pet's photo, kept on the device. */
  cartoons?: {
    photoKey: string
    hero?: string
    status?: 'ready' | 'failed'
    scenes: { id: string; label: string; image: string }[]
  }
  colorMarkings?: string
  allergies?: string
  vetName?: string
  vetPhone?: string
  chipNo?: string
  demo?: boolean
  insurance?: {
    provider?: string
    plan?: string
    annualLimit?: number
    copayPct?: number
    renewal?: string
  }
  [key: string]: unknown
}

export interface CareRecord {
  id: string
  petId: string
  date: string
  time?: string
  type: string
  value?: number
  unit?: string
  note?: string
  [key: string]: unknown
}

export interface Expense {
  id: string
  petId: string
  date: string
  category?: string
  amount: number
  note?: string
  [key: string]: unknown
}

export interface DoseCheck {
  id: string
  petId: string
  date: string
  time: string
  takenAt: string
  minutesOff: number
}

export interface AidQA {
  id: string
  petId: string
  date: string
  time?: string
  question: string
  answer?: string
  [key: string]: unknown
}

export interface ChatDraft {
  type: 'record' | 'expense'
  recordType?: string
  value?: number
  amount?: number
  category?: string
  note: string
}

/** Live assistant thread. aidQA stays an archive of question and answer pairs. */
export interface ChatTurn {
  id: string
  petId: string
  role: 'user' | 'assistant'
  text: string
  emergency?: boolean
  draft?: ChatDraft
  saved?: boolean
}

export interface CaseItem {
  id: string
  petId: string
  title?: string
  condition?: string
  startDate?: string
  status?: string
  [key: string]: unknown
}

export interface Vaccine {
  id: string
  petId: string
  name?: string
  date?: string
  nextDue?: string
  [key: string]: unknown
}

export interface PawDB {
  pets: Pet[]
  records: CareRecord[]
  expenses: Expense[]
  sessions: unknown[]
  funds: Record<string, unknown>
  cases: CaseItem[]
  aidQA: AidQA[]
  chats: ChatTurn[]
  foodStocks: Record<string, unknown>
  vaccines: Vaccine[]
  doseChecks: DoseCheck[]
  [key: string]: unknown
}

export const DB_KEY = 'pawlog-db-v1'
export const AI_KEY = 'pawlog-ai-v1'
export const ACTIVE_PET_KEY = 'pawlog-active-pet-v1'
export const NOTIFY_LOG_KEY = 'pawlog-med-notification-log-v1'
export const OWNER_PHONE_KEY = 'pawlog-owner-phone'

export type PetStatus = 'healthy' | 'watch' | 'isolated' | 'boarding'

export const PET_STATUS: { id: PetStatus; label: string }[] = [
  { id: 'healthy', label: '💚 健康' },
  { id: 'watch', label: '🟡 觀察中' },
  { id: 'isolated', label: '🔴 隔離中' },
  { id: 'boarding', label: '🧳 寄養中' },
]

export interface FoodStock {
  bagG: number
  startDate: string
  dailyG: number
}

export interface TrainSession {
  id: string
  petId: string
  date: string
  week: number
  attempts: number
  successes: number
  note?: string
}

export interface Fund {
  target: number
  saved: number
}

export function petStatus(pet: Pet): PetStatus {
  const value = pet.status
  if (value === 'watch' || value === 'isolated' || value === 'boarding' || value === 'healthy') return value
  return 'healthy'
}

export const SPECIES: { id: Species; label: string; emoji: string }[] = [
  { id: 'dog', label: '狗', emoji: '🐕' },
  { id: 'cat', label: '貓', emoji: '🐈' },
  { id: 'rabbit', label: '兔', emoji: '🐇' },
  { id: 'bird', label: '雀鳥', emoji: '🦜' },
  { id: 'reptile', label: '爬蟲', emoji: '🦎' },
  { id: 'other', label: '其他', emoji: '🐾' },
]

export const RECORD_LABEL: Record<string, string> = {
  weight: '體重',
  water: '飲水',
  walk: '散步',
  sleep: '睡眠',
  food: '進食',
  groom: '護理',
  med: '藥物',
  breath: '呼吸',
  poo: '便便',
  pee: '尿尿',
  note: '日記',
  temp: '體溫',
}

export function speciesMeta(species: string) {
  return SPECIES.find((item) => item.id === species) ?? SPECIES[SPECIES.length - 1]
}

export function isDemoPet(pet: Pet) {
  return pet.demo === true || pet.id.startsWith('pet-demo-')
}
