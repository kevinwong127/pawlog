import { createContext, useContext, useState, type ReactNode } from 'react'
import { installDemo, type DemoKind } from './lib/demo'
import { addDays, formatDate, formatTime, startOfDay, uid } from './lib/dates'
import { checkInDose, syncMedFlags } from './lib/meds'
import { withChatThread, withoutChatThread } from './lib/chat'
import { loadActivePetId, loadDb, saveActivePetId, saveDb, withoutDemo } from './lib/storage'
import type { ChatTurn, FoodStock, Fund, Med, PawDB, Pet, Species, TrainSession } from './lib/types'

interface Store {
  ok: boolean
  db: PawDB
  active: Pet | null
  setActiveId: (id: string) => void
  loadDemo: (kind?: DemoKind) => boolean
  dismissDemo: () => void
  addPet: (input: { name: string; species: Species; breed?: string; birthday?: string; sex?: 'male' | 'female'; conditions: string[] }) => void
  updatePet: (petId: string, patch: Partial<Pet>) => void
  saveMeds: (petId: string, meds: Med[]) => void
  checkIn: (time: string) => void
  addRecord: (input: { type: string; value?: number; unit?: string; note?: string; date?: string; time?: string; petId?: string }) => void
  copyYesterday: () => number
  addExpense: (input: { amount: number; category: string; note: string; date?: string }) => void
  deleteExpense: (id: string) => void
  setFoodStock: (petId: string, stock: FoodStock) => void
  addVaccine: (input: { petId: string; name: string; date: string; nextDue: string }) => void
  deleteVaccine: (id: string) => void
  addCase: (input: { title: string; condition?: string }) => void
  closeCase: (id: string) => void
  setFund: (petId: string, fund: Fund) => void
  addSavings: (petId: string, amount: number) => void
  setInsurance: (petId: string, insurance: Pet['insurance']) => void
  addSession: (input: Omit<TrainSession, 'id' | 'date'> & { date?: string }) => void
  rememberAnswer: (question: string, answer: string) => void
  saveChat: (petId: string, turns: ChatTurn[]) => void
  recordExchange: (petId: string, turns: ChatTurn[], question: string, answer: string) => void
  clearChat: (petId: string) => void
  replaceDb: (next: PawDB) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [boot] = useState(() => loadDb(localStorage))
  const [db, setDb] = useState<PawDB>(boot.db)
  const [activeId, setActiveIdState] = useState(() => loadActivePetId(localStorage) ?? '')
  const active = db.pets.find((pet) => pet.id === activeId) ?? db.pets[0] ?? null

  const commit = (next: PawDB, nextActive?: string) => {
    saveDb(localStorage, next)
    setDb(next)
    const id = nextActive && next.pets.some((pet) => pet.id === nextActive) ? nextActive : next.pets.find((pet) => pet.id === activeId)?.id ?? next.pets[0]?.id ?? ''
    if (id) saveActivePetId(localStorage, id)
    setActiveIdState(id)
  }

  const api: Store = {
    ok: boot.ok,
    db,
    active,
    setActiveId: (id) => {
      saveActivePetId(localStorage, id)
      setActiveIdState(id)
    },
    loadDemo: (kind = 'mimmy') => {
      const next = installDemo(db, kind)
      if (next === db) return false
      commit(next, next.pets[0]?.id)
      return true
    },
    dismissDemo: () => commit(withoutDemo(db)),
    addPet: (input) => {
      const pet: Pet = {
        id: uid('pet-'),
        name: input.name.trim(),
        species: input.species,
        breed: input.breed?.trim() || undefined,
        birthday: input.birthday || undefined,
        sex: input.sex,
        emoji: input.species === 'cat' ? '🐈' : input.species === 'dog' ? '🐕' : '🐾',
        status: 'healthy',
        conditions: input.conditions,
        meds: [],
        demo: false,
      }
      const base = db.pets.some((item) => item.demo) ? withoutDemo(db) : db
      commit({ ...base, pets: [...base.pets, pet] }, pet.id)
    },
    updatePet: (petId, patch) => {
      setDb((current) => {
        const next = { ...current, pets: current.pets.map((pet) => (pet.id === petId ? { ...pet, ...patch } : pet)) }
        saveDb(localStorage, next)
        return next
      })
    },
    saveMeds: (petId, meds) => {
      commit({
        ...db,
        pets: db.pets.map((pet) => (pet.id === petId ? { ...pet, meds: meds.map((med) => syncMedFlags(med)) } : pet)),
      }, petId)
    },
    checkIn: (time) => {
      if (!active) return
      const next = structuredClone(db)
      const pet = next.pets.find((item) => item.id === active.id)
      if (!pet) return
      checkInDose(next, pet, time, new Date())
      commit(next, pet.id)
    },
    addRecord: (input) => {
      const petId = input.petId ?? active?.id
      if (!petId) return
      const now = new Date()
      const next = structuredClone(db)
      next.records.unshift({
        id: uid('rec-'),
        petId,
        date: input.date ?? formatDate(now),
        time: input.time ?? formatTime(now),
        type: input.type,
        value: input.value,
        unit: input.unit,
        note: input.note ?? '',
      })
      commit(next, petId)
    },
    copyYesterday: () => {
      if (!active) return 0
      const yesterday = formatDate(addDays(startOfDay(new Date()), -1))
      const today = formatDate(new Date())
      const source = db.records.filter((row) => row.petId === active.id && row.date === yesterday)
      if (source.length === 0) return 0
      const next = structuredClone(db)
      const copies = source.map((row) => ({ ...row, id: uid('rec-'), date: today }))
      next.records = [...copies, ...next.records]
      commit(next, active.id)
      return copies.length
    },
    addExpense: (input) => {
      if (!active) return
      const next = structuredClone(db)
      next.expenses.unshift({
        id: uid('ex-'),
        petId: active.id,
        date: input.date ?? formatDate(new Date()),
        category: input.category,
        amount: input.amount,
        note: input.note,
      })
      commit(next, active.id)
    },
    deleteExpense: (id) => commit({ ...db, expenses: db.expenses.filter((row) => row.id !== id) }),
    setFoodStock: (petId, stock) => commit({ ...db, foodStocks: { ...db.foodStocks, [petId]: stock } }, petId),
    addVaccine: (input) => {
      const next = structuredClone(db)
      next.vaccines.unshift({ id: uid('vx-'), petId: input.petId, name: input.name, date: input.date, nextDue: input.nextDue })
      commit(next, input.petId)
    },
    deleteVaccine: (id) => commit({ ...db, vaccines: db.vaccines.filter((row) => row.id !== id) }),
    addCase: (input) => {
      if (!active) return
      const next = structuredClone(db)
      next.cases.unshift({ id: uid('case-'), petId: active.id, title: input.title, condition: input.condition, startDate: formatDate(new Date()), status: 'active' })
      commit(next, active.id)
    },
    closeCase: (id) => commit({ ...db, cases: db.cases.map((row) => (row.id === id ? { ...row, status: 'closed' } : row)) }),
    setFund: (petId, fund) => commit({ ...db, funds: { ...db.funds, [petId]: fund } }, petId),
    addSavings: (petId, amount) => {
      const current = (db.funds[petId] as Fund | undefined) ?? { target: 100000, saved: 0 }
      commit({ ...db, funds: { ...db.funds, [petId]: { ...current, saved: current.saved + amount } } }, petId)
    },
    setInsurance: (petId, insurance) => {
      commit({ ...db, pets: db.pets.map((pet) => (pet.id === petId ? { ...pet, insurance } : pet)) }, petId)
    },
    addSession: (input) => {
      const next = structuredClone(db)
      next.sessions.unshift({ ...input, id: uid('tr-'), date: input.date ?? formatDate(new Date()) })
      commit(next, input.petId)
    },
    replaceDb: (next) => commit(next, next.pets[0]?.id),
    rememberAnswer: (question, answer) => {
      if (!active) return
      const now = new Date()
      const next = structuredClone(db)
      next.aidQA.unshift({ id: uid('qa-'), petId: active.id, date: formatDate(now), time: formatTime(now), question, answer })
      commit(next, active.id)
    },
    saveChat: (petId, turns) => commit(withChatThread(db, petId, turns), petId),
    recordExchange: (petId, turns, question, answer) => {
      const now = new Date()
      const next = withChatThread(structuredClone(db), petId, turns)
      next.aidQA.unshift({ id: uid('qa-'), petId, date: formatDate(now), time: formatTime(now), question, answer })
      commit(next, petId)
    },
    clearChat: (petId) => commit(withoutChatThread(db, petId), petId),
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore() {
  const store = useContext(Ctx)
  if (!store) throw new Error('store missing')
  return store
}
