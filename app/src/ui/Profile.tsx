import { useState } from 'react'
import { medTimes } from '../lib/meds'
import { askNotifyPermission, notifyPermission } from '../lib/notify'
import { isDemoPet, SPECIES, type Med, type Pet, type Species } from '../lib/types'
import { useStore } from '../store'

export function Profile({ onNotify }: { onNotify: () => void }) {
  const { db, active, setActiveId, saveMeds, dismissDemo, addPet } = useStore()
  const [adding, setAdding] = useState(false)
  const [permission, setPermission] = useState(notifyPermission())
  const [name, setName] = useState('')
  const [species, setSpecies] = useState<Species>('dog')

  return (
    <div>
      <section className="card stack">
        <h2>寵物</h2>
        {db.pets.length > 1 ? (
          <label>而家睇緊
            <select value={active?.id ?? ''} onChange={(event) => setActiveId(event.target.value)}>
              {db.pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}{isDemoPet(pet) ? '（示範）' : ''}</option>)}
            </select>
          </label>
        ) : <p>{active?.name}</p>}
        {db.pets.some((pet) => isDemoPet(pet)) ? (
          <button className="btn danger" type="button" data-testid="dismiss-demo" onClick={dismissDemo}>清除示範，重新開始</button>
        ) : (
          <button className="btn secondary" type="button" onClick={() => setAdding((open) => !open)}>加一隻毛孩</button>
        )}
        {adding ? (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!name.trim()) return
              addPet({ name, species, conditions: [] })
              setName('')
              setAdding(false)
            }}
          >
            <label>名字<input value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label>種類
              <select value={species} onChange={(event) => setSpecies(event.target.value as Species)}>
                {SPECIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <button className="btn" type="submit">儲存</button>
          </form>
        ) : null}
      </section>

      {active ? <MedEditor key={active.id} pet={active} onSave={(meds) => saveMeds(active.id, meds)} /> : null}

      <section className="card stack">
        <h2>通知</h2>
        <p className="muted">開 App、返到個畫面時會再檢查。支援定時通知嘅瀏覽器會嘗試排下一劑。iPhone 好多時冇準時系統通知，首頁橫額同藥物清單先算數。</p>
        <p>而家狀態：{permission === 'granted' ? '已允許' : permission === 'denied' ? '已拒絕' : permission === 'unsupported' ? '呢個瀏覽器冇通知' : '未問過'}</p>
        <button
          className="btn"
          type="button"
          data-testid="enable-notify"
          onClick={async () => {
            setPermission(await askNotifyPermission())
            onNotify()
          }}
        >開啟藥物通知</button>
      </section>

      {active?.insurance?.provider ? <section className="card"><h2>保險</h2><p>{String(active.insurance.provider)} {active.insurance.plan ?? ''}</p></section> : null}
      {active?.vetPhone ? <section className="card"><h2>獸醫</h2><p>{active.vetName} {active.vetPhone}</p></section> : null}
      <p className="muted" style={{ marginTop: 12 }}>資料留喺呢部機。已經有嘅寵物唔會被更新洗走；淨係「示範」先可以一次過清除。</p>
    </div>
  )
}

function MedEditor({ pet, onSave }: { pet: Pet; onSave: (meds: Med[]) => void }) {
  const [meds, setMeds] = useState<Med[]>(() => pet.meds.map((med) => ({ ...med, times: medTimes(med) })))
  return (
    <section className="card stack">
      <h2>藥物時間表</h2>
      <p className="muted">寫藥名、劑量同時間（08:00）。舊檔案如果只標咗朝或晚，會當成 08:00 同 20:00。</p>
      {meds.map((med, index) => (
        <div className="med-edit stack" key={med.id}>
          <label>藥名<input value={med.name} onChange={(event) => patch(index, { name: event.target.value })} /></label>
          <label>劑量<input value={med.dose ?? ''} onChange={(event) => patch(index, { dose: event.target.value })} placeholder="例如 ½ 粒" /></label>
          <label>時間（逗號分隔）
            <input value={(med.times ?? []).join(', ')} onChange={(event) => patch(index, { times: event.target.value.split(/[,，\s]+/).filter(Boolean) })} />
          </label>
          <button className="btn danger" type="button" onClick={() => setMeds(meds.filter((_, item) => item !== index))}>刪除呢隻藥</button>
        </div>
      ))}
      <div className="row">
        <button className="btn secondary" type="button" onClick={() => setMeds([...meds, { id: `med-${Date.now()}`, name: '', dose: '', times: ['08:00'], remind: true }])}>加藥</button>
        <button className="btn" type="button" onClick={() => onSave(meds.filter((med) => med.name.trim()))}>儲存時間表</button>
      </div>
    </section>
  )

  function patch(index: number, next: Partial<Med>) {
    setMeds(meds.map((med, item) => (item === index ? { ...med, ...next } : med)))
  }
}
