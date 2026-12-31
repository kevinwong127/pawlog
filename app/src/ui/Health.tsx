import { useState } from 'react'
import { addDays, formatDate, startOfDay } from '../lib/dates'
import { yesterdayDate } from '../lib/missingLogs'
import { CAT_VACCINES, DOG_VACCINES } from '../lib/pantry'
import { chineseReport, monitorRows, referralLetter, buildVetSnapshot } from '../lib/share'
import { dailySeries } from '../lib/stats'
import { RECORD_LABEL } from '../lib/types'
import { useStore } from '../store'
import { Trend } from './Chart'
import { DayPick } from './DayPick'

const TYPES = [
  { type: 'weight', label: '體重', unit: 'kg' },
  { type: 'temp', label: '體溫', unit: '°C' },
  { type: 'food', label: '食量', unit: 'g' },
  { type: 'water', label: '飲水', unit: 'ml' },
  { type: 'sleep', label: '睡眠', unit: '小時' },
  { type: 'med', label: '藥物', unit: '' },
  { type: 'groom', label: '美容', unit: '' },
  { type: 'note', label: '日記', unit: '' },
  { type: 'poo', label: '便便', unit: '次' },
  { type: 'pee', label: '尿尿', unit: '次' },
  { type: 'breath', label: '呼吸', unit: '下/分鐘' },
  { type: 'walk', label: '散步', unit: '分鐘' },
]

const CHARTS = [
  { type: 'weight', title: '體重', unit: 'kg', mode: 'last' as const, days: 120 },
  { type: 'water', title: '飲水', unit: 'ml', mode: 'sum' as const, days: 30 },
  { type: 'walk', title: '運動', unit: '分鐘', mode: 'sum' as const, days: 30 },
  { type: 'sleep', title: '睡眠', unit: '小時', mode: 'sum' as const, days: 30 },
  { type: 'breath', title: '呼吸率', unit: '下/分鐘', mode: 'last' as const, days: 30 },
]

export function Health() {
  const store = useStore()
  const { db, active } = store
  const [type, setType] = useState('breath')
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const [chart, setChart] = useState('weight')
  const [caseTitle, setCaseTitle] = useState('')
  const [vaxName, setVaxName] = useState('')
  const [vaxDate, setVaxDate] = useState(formatDate(new Date()))
  const [years, setYears] = useState(1)
  const [english, setEnglish] = useState(false)
  const [copied, setCopied] = useState('')
  const [pane, setPane] = useState<'overview' | 'log' | 'follow'>('overview')
  const [day, setDay] = useState<'today' | 'yesterday'>('today')
  if (!active) return null
  const now = new Date()
  const selected = TYPES.find((item) => item.type === type) ?? TYPES[0]
  const chartSpec = CHARTS.find((item) => item.type === chart) ?? CHARTS[0]
  const points = dailySeries(db, active, chartSpec.type, now, chartSpec.days, chartSpec.mode)
  const logs = db.records.filter((row) => row.petId === active.id).slice().sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? ''))).slice(0, 30)
  const rows = monitorRows(active, db, now)
  const presets = active.species === 'cat' ? CAT_VACCINES : DOG_VACCINES
  const snapshot = buildVetSnapshot(active, db, now)
  const report = english ? referralLetter(snapshot) : chineseReport(snapshot)
  const activeCase = db.cases.find((item) => item.petId === active.id && item.status === 'active')
  const weightNow = dailySeries(db, active, 'weight', now, 120, 'last').at(-1)?.value
  const breathNow = dailySeries(db, active, 'breath', now, 30, 'last').at(-1)?.value

  return (
    <div data-testid="health-tab">
      {activeCase ? <section className="banner">跟進中：{activeCase.title}{activeCase.condition ? `（${activeCase.condition}）` : ''} <button className="btn secondary" type="button" onClick={() => store.closeCase(activeCase.id)}>完結</button></section> : null}
      <div className="tiles">
        <article className="tile sand"><span>體重</span><strong>{weightNow ?? '—'}</strong><small>{weightNow ? 'kg' : '未有記錄'}</small></article>
        <article className="tile mist"><span>呼吸</span><strong>{breathNow ?? '—'}</strong><small>{breathNow ? '下/分鐘' : '未有記錄'}</small></article>
      </div>
      <div className="segments">
        <button type="button" className={pane === 'overview' ? 'on' : ''} onClick={() => setPane('overview')}>概況</button>
        <button type="button" className={pane === 'log' ? 'on' : ''} onClick={() => setPane('log')}>記錄</button>
        <button type="button" className={pane === 'follow' ? 'on' : ''} onClick={() => setPane('follow')}>跟進</button>
      </div>
      {pane === 'log' ? <form className="card stack" onSubmit={(event) => {
        event.preventDefault()
        const numeric = value.trim() === '' ? undefined : Number(value)
        if (value.trim() !== '' && !Number.isFinite(numeric)) return
        store.addRecord({ type, value: numeric, unit: selected.unit || undefined, note, date: day === 'yesterday' ? yesterdayDate(now) : formatDate(now) })
        setValue('')
        setNote('')
      }}>
        <div className="pet-head">
          <h2>記一筆</h2>
          <button className="btn secondary" type="button" data-testid="copy-yesterday" onClick={() => setCopied(store.copyYesterday() ? '已複製尋日' : '尋日未有記錄')}>複製尋日</button>
        </div>
        {copied ? <p className="muted">{copied}</p> : null}
        <DayPick value={day} onChange={setDay} testId="health-day" />
        <p className="muted">遲記都可以補尋日，唔會擋住。</p>
        <label>類型
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {TYPES.map((item) => <option key={item.type} value={item.type}>{item.label}</option>)}
          </select>
        </label>
        {selected.unit ? <label>{selected.label}（{selected.unit}）<input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} /></label> : null}
        <label>備註<input value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <button className="btn" type="submit">儲存記錄</button>
      </form> : null}
      {pane === 'overview' ? <section className="card">
        <div className="chips">
          {CHARTS.map((item) => <button key={item.type} type="button" className={chart === item.type ? 'chip-on' : ''} onClick={() => setChart(item.type)}>{item.title}</button>)}
        </div>
        <Trend embedded title={chartSpec.title} unit={chartSpec.unit} points={points} testId={chartSpec.type === 'breath' ? 'breath-chart' : chartSpec.type === 'weight' ? 'weight-chart' : 'trend-chart'} />
      </section> : null}
      {pane === 'follow' ? <><section className="card print-sheet" data-testid="monitor-sheet">
        <div className="pet-head"><h2>每日監測表</h2><button className="btn secondary no-print" type="button" onClick={() => window.print()}>列印</button></div>
        <div className="monitor-scroll">
        <table>
          <thead><tr><th>日期</th><th>早</th><th>夜</th><th>呼吸</th><th>便/尿</th><th>進食</th><th>事項</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={7}>未有記錄</td></tr> : rows.map((row) => (
              <tr key={row.date}><td>{row.date.slice(5)}</td><td>{row.morningMed}</td><td>{row.nightMed}</td><td>{row.breath}</td><td>{row.pooPee}</td><td>{row.food}</td><td>{row.notes}</td></tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>
      <section className="card stack">
        <h2>個案</h2>
        <label>標題<input value={caseTitle} onChange={(event) => setCaseTitle(event.target.value)} placeholder="例如：心臟病跟進" /></label>
        <button className="btn" type="button" onClick={() => { if (!caseTitle.trim()) return; store.addCase({ title: caseTitle.trim(), condition: active.conditions[0] }); setCaseTitle('') }}>開案</button>
      </section>
      <section className="card stack">
        <h2>疫苗</h2>
        <div className="chips">{presets.map((name) => <button key={name} type="button" onClick={() => setVaxName(name)}>{name}</button>)}</div>
        <label>名稱<input value={vaxName} onChange={(event) => setVaxName(event.target.value)} /></label>
        <label>打咗日期<input type="date" value={vaxDate} onChange={(event) => setVaxDate(event.target.value)} /></label>
        <label>幾多年度打一次
          <select value={years} onChange={(event) => setYears(Number(event.target.value))}><option value={1}>1 年</option><option value={3}>3 年</option></select>
        </label>
        <button className="btn" type="button" onClick={() => {
          if (!vaxName.trim() || !vaxDate) return
          const due = addDays(startOfDay(new Date(vaxDate)), years * 365)
          store.addVaccine({ petId: active.id, name: vaxName.trim(), date: vaxDate, nextDue: formatDate(due) })
          setVaxName('')
        }}>加入疫苗</button>
        {db.vaccines.filter((row) => row.petId === active.id).map((row) => (
          <div className="log" key={row.id}><span>{row.name} · 下次 {row.nextDue}</span><button className="btn secondary" type="button" onClick={() => store.deleteVaccine(row.id)}>刪</button></div>
        ))}
      </section>
      <section className="card" data-testid="vet-report">
        <div className="pet-head">
          <h2>{english ? 'Veterinary Referral Letter' : '獸醫報告'}</h2>
          <button className="btn secondary" type="button" onClick={() => setEnglish((value) => !value)}>{english ? '中文' : 'EN'}</button>
        </div>
        {active.allergies ? <p className="banner alert">過敏：{String(active.allergies)}</p> : null}
        <pre className="report">{report}</pre>
        <div className="row no-print">
          <button className="btn secondary" type="button" onClick={() => window.print()}>列印</button>
          <button className="btn" type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(report)}`, '_blank', 'noopener')}>WhatsApp</button>
        </div>
        <div className="subsection">
          <h2>最近紀錄</h2>
          {logs.map((row) => <div className="log" key={row.id}><span>{row.date.slice(5)} {RECORD_LABEL[row.type] ?? row.type}</span><span>{row.value ?? ''} {row.unit ?? ''} {row.note ?? ''}</span></div>)}
        </div>
      </section></> : null}
    </div>
  )
}
