import { useState } from 'react'
import { formatDate } from '../lib/dates'
import { missingToday, yesterdayDate, type MissingItem } from '../lib/missingLogs'
import type { PawDB, Pet } from '../lib/types'
import { useStore } from '../store'
import { DayPick } from './DayPick'

export function MissingToday({ pet, db, now }: { pet: Pet; db: PawDB; now: Date }) {
  const { addRecord, addSession } = useStore()
  const items = missingToday(pet, db, now)
  const [open, setOpen] = useState<MissingItem | null>(null)
  const [value, setValue] = useState('')
  const [day, setDay] = useState<'today' | 'yesterday'>('today')
  if (items.length === 0) return null

  const date = day === 'yesterday' ? yesterdayDate(now) : formatDate(now)

  function save(item: MissingItem) {
    if (item.kind === 'recall') {
      addSession({ petId: pet.id, week: 1, attempts: 0, successes: 0, note: '補記召回', date })
      setOpen(null)
      return
    }
    if (item.needsValue) {
      const numeric = Number(value)
      if (value.trim() === '' || !Number.isFinite(numeric)) return
      addRecord({
        type: item.kind,
        value: numeric,
        unit: item.unit,
        note: item.kind === 'walk' ? '散步' : '',
        date,
      })
    } else if (item.kind === 'food') {
      addRecord({ type: 'food', note: value.trim() || '補記進食', date })
    } else {
      addRecord({ type: 'poo', value: 1, unit: '次', note: value.trim(), date })
    }
    setOpen(null)
    setValue('')
  }

  return (
    <section className="card stack" data-testid="missing-today">
      <h2>今日未記</h2>
      <p className="muted">下面係今日未寫低嘅項目。撳一下就可以即刻記，亦可以補尋日。</p>
      {items.map((item) => (
        <div className="slot" key={item.kind}>
          <strong>{item.label}</strong>
          <button
            className="btn secondary"
            type="button"
            data-testid={`missing-${item.kind}`}
            onClick={() => {
              setOpen(item)
              setValue('')
              setDay('today')
            }}
          >
            {item.action}
          </button>
        </div>
      ))}
      {open ? (
        <form
          className="stack missing-form"
          data-testid="missing-form"
          onSubmit={(event) => {
            event.preventDefault()
            save(open)
          }}
        >
          <DayPick value={day} onChange={setDay} testId="missing-day" />
          {open.kind === 'recall' ? <p className="muted">會記低一次召回訓練。詳細次數可以之後喺生活頁補。</p> : null}
          {open.kind === 'food' ? <label>進食備註<input value={value} onChange={(event) => setValue(event.target.value)} placeholder="例如：朝餐食晒" /></label> : null}
          {open.kind === 'poo' ? <label>便便備註<input value={value} onChange={(event) => setValue(event.target.value)} placeholder="形狀顏色，可留空" /></label> : null}
          {open.needsValue ? <label>{open.label}{open.unit ? `（${open.unit}）` : ''}<input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} /></label> : null}
          <button className="btn" type="submit" data-testid="missing-save">儲存{day === 'yesterday' ? '尋日' : '今日'}</button>
        </form>
      ) : null}
    </section>
  )
}
