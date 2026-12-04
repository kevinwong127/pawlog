import { useState } from 'react'
import { RECORD_LABEL } from '../lib/types'
import { recentValues } from '../lib/stats'
import { useStore } from '../store'
import { Trend } from './Chart'

const QUICK = [
  { type: 'breath', label: '呼吸', unit: '下/分鐘' },
  { type: 'weight', label: '體重', unit: 'kg' },
  { type: 'poo', label: '便便', unit: '次' },
  { type: 'food', label: '進食', unit: 'g' },
  { type: 'note', label: '日記', unit: '' },
]

export function Health() {
  const { db, active, addRecord } = useStore()
  const [type, setType] = useState('breath')
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  if (!active) return null
  const now = new Date()
  const logs = db.records.filter((row) => row.petId === active.id).slice().sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? ''))).slice(0, 20)
  const weights = recentValues(db, active, 'weight', now, 120).map((row) => ({ date: row.date, value: row.value as number }))
  const breaths = recentValues(db, active, 'breath', now, 30).map((row) => ({ date: row.date, value: row.value as number }))
  const selected = QUICK.find((item) => item.type === type) ?? QUICK[0]
  const activeCase = db.cases.find((item) => item.petId === active.id && item.status === 'active')

  return (
    <div>
      {activeCase ? <section className="banner">跟進中：{activeCase.title}{activeCase.condition ? `（${activeCase.condition}）` : ''}</section> : null}
      <form
        className="card stack"
        onSubmit={(event) => {
          event.preventDefault()
          const numeric = value.trim() === '' ? undefined : Number(value)
          if (value.trim() !== '' && !Number.isFinite(numeric)) return
          addRecord({ type, value: numeric, unit: selected.unit || undefined, note })
          setValue('')
          setNote('')
        }}
      >
        <h2>記一筆</h2>
        <label>類型
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {QUICK.map((item) => <option key={item.type} value={item.type}>{item.label}</option>)}
          </select>
        </label>
        {selected.unit ? <label>{selected.label}（{selected.unit}）<input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} /></label> : null}
        <label>備註<input value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <button className="btn" type="submit">儲存記錄</button>
      </form>
      <Trend title="體重" unit="kg" points={weights} testId="weight-chart" />
      <Trend title="呼吸率" unit="下/分鐘" points={breaths} testId="breath-chart" />
      <section className="card">
        <h2>最近紀錄</h2>
        {logs.length === 0 ? <p className="muted">未有紀錄。</p> : logs.map((row) => (
          <div className="log" key={row.id}>
            <span>{row.date.slice(5)} {row.time ?? ''} {RECORD_LABEL[row.type] ?? row.type}</span>
            <span>{row.value ?? ''} {row.unit ?? ''} {row.note ?? ''}</span>
          </div>
        ))}
      </section>
    </div>
  )
}
