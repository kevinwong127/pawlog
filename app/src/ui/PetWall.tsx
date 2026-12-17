import { useRef, useState } from 'react'
import { formatDate } from '../lib/dates'
import { resizeImage } from '../lib/photo'
import { PET_STATUS, petStatus, speciesMeta, type Pet, type PetStatus } from '../lib/types'
import { useStore } from '../store'

export function PetWall({ onClose }: { onClose: () => void }) {
  const { db, setActiveId, updatePet, addPet } = useStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PetStatus | 'all'>('all')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [species, setSpecies] = useState<'cat' | 'dog'>('cat')
  const today = formatDate(new Date())
  const order: PetStatus[] = ['isolated', 'watch', 'boarding', 'healthy']
  const pets = db.pets
    .filter((pet) => pet.name.toLowerCase().includes(query.trim().toLowerCase()))
    .filter((pet) => filter === 'all' || petStatus(pet) === filter)
    .sort((a, b) => order.indexOf(petStatus(a)) - order.indexOf(petStatus(b)))

  return (
    <section className="card" data-testid="pet-wall">
      <div className="pet-head">
        <h2>全部寵物</h2>
        <button className="btn secondary" type="button" onClick={onClose}>返回</button>
      </div>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋名字" />
      <div className="chips" style={{ marginTop: 8 }}>
        <button type="button" onClick={() => setFilter('all')}>全部</button>
        {PET_STATUS.map((item) => <button key={item.id} type="button" onClick={() => setFilter(item.id)}>{item.label}</button>)}
      </div>
      <div className="wall">
        {pets.map((pet) => <PetCard key={pet.id} pet={pet} today={today} onOpen={() => { setActiveId(pet.id); onClose() }} onPhoto={(photo) => updatePet(pet.id, { photo, cartoons: undefined })} onStatus={(status) => updatePet(pet.id, { status })} />)}
        <button className="wall-card" type="button" onClick={() => setAdding(true)}>＋ 加寵物</button>
      </div>
      {adding ? (
        <form className="stack" style={{ marginTop: 10 }} onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return; addPet({ name, species, conditions: [] }); setAdding(false); setName('') }}>
          <label>名字<input value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>種類
            <select value={species} onChange={(event) => setSpecies(event.target.value as 'cat' | 'dog')}>
              <option value="cat">貓</option>
              <option value="dog">狗</option>
            </select>
          </label>
          <button className="btn" type="submit">加入</button>
        </form>
      ) : null}
    </section>
  )
}

function PetCard({ pet, today, onOpen, onPhoto, onStatus }: { pet: Pet; today: string; onOpen: () => void; onPhoto: (photo: string) => void; onStatus: (status: PetStatus) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const meta = speciesMeta(String(pet.species))
  const badge = PET_STATUS.find((item) => item.id === petStatus(pet))
  const { db } = useStore()
  const todayRows = db.records.filter((row) => row.petId === pet.id && row.date === today)
  const meal = todayRows.find((row) => row.type === 'food' && (row.note ?? '').startsWith('朝餐'))
  const med = todayRows.some((row) => row.type === 'med' && (row.note ?? '').startsWith('早藥'))
  const bits = [meal ? meal.note : '', pet.meds.length > 0 && !med ? '早藥未食' : '']
  return (
    <article className={`wall-card status-${petStatus(pet)}`}>
      <button type="button" className="wall-main" onClick={onOpen}>
        {pet.photo ? <img src={String(pet.photo)} alt="" /> : <span className="wall-emoji">{pet.emoji ?? meta.emoji}</span>}
        <strong>{pet.name}</strong>
        <span className="pill">{badge?.label}</span>
        <span className="muted">{bits.filter(Boolean).join(' · ') || '今日未有快記'}</span>
      </button>
      <div className="row">
        <button type="button" className="btn secondary" onClick={() => file.current?.click()}>相</button>
        <select value={petStatus(pet)} onChange={(event) => onStatus(event.target.value as PetStatus)} aria-label={`${pet.name} 狀態`}>
          {PET_STATUS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={async (event) => {
        const picked = event.target.files?.[0]
        if (!picked) return
        const data = await resizeImage(picked, 480, 0.75)
        onPhoto(`data:image/jpeg;base64,${data}`)
      }} />
    </article>
  )
}
