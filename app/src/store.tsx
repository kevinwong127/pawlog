import { createContext, useContext, useState, type ReactNode } from 'react'
import { installDemo } from './lib/demo'
import { formatDate, formatTime, uid } from './lib/dates'
import { checkInDose, syncMedFlags } from './lib/meds'
import { loadActivePetId, loadDb, saveActivePetId, saveDb, withoutDemo } from './lib/storage'
import type { Med, PawDB, Pet, Species } from './lib/types'

interface Store {
  ok: boolean
  db: PawDB
  active: Pet | null
  setActiveId: (id: string) => void
  loadDemo: () => void
  dismissDemo: () => void
  addPet: (input: { name: string; species: Species; breed?: string; birthday?: string; sex?: 'male' | 'female'; conditions: string[] }) => void
  saveMeds: (petId: string, meds: Med[]) => void
  checkIn: (time: string) => void
  addRecord: (input: { type: string; value?: number; unit?: string; note?: string }) => void
  addExpense: (input: { amount: number; category: string; note: string }) => void
  rememberAnswer: (question: string, answer: string) => void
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
    const id = nextActive && next.pets.some((pet) => pet.id === nextActive) ? nextActive : next.pets[0]?.id ?? ''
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
    loadDemo: () => commit(installDemo(db), 'pet-demo-mimmy'),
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
        conditions: input.conditions,
        meds: [],
        demo: false,
      }
      const base = db.pets.some((item) => item.demo) ? withoutDemo(db) : db
      commit({ ...base, pets: [...base.pets, pet] }, pet.id)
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
      if (!active) return
      const now = new Date()
      const next = structuredClone(db)
      next.records.unshift({
        id: uid('rec-'),
        petId: active.id,
        date: formatDate(now),
        time: formatTime(now),
        type: input.type,
        value: input.value,
        unit: input.unit,
        note: input.note ?? '',
      })
      commit(next, active.id)
    },
    addExpense: (input) => {
      if (!active) return
      const next = structuredClone(db)
      next.expenses.unshift({
        id: uid('ex-'),
        petId: active.id,
        date: formatDate(new Date()),
        category: input.category,
        amount: input.amount,
        note: input.note,
      })
      commit(next, active.id)
    },
    rememberAnswer: (question, answer) => {
      if (!active) return
      const now = new Date()
      const next = structuredClone(db)
      next.aidQA.unshift({
        id: uid('qa-'),
        petId: active.id,
        date: formatDate(now),
        time: formatTime(now),
        question,
        answer,
      })
      commit(next, active.id)
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore() {
  const store = useContext(Ctx)
  if (!store) throw new Error('store missing')
  return store
}
