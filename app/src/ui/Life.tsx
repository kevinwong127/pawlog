import { useEffect, useRef, useState } from 'react'
import { daysSince, formatDate } from '../lib/dates'
import { yesterdayDate } from '../lib/missingLogs'
import { lookupFood } from '../lib/foods'
import { missedMeals } from '../lib/reminders'
import { CAT_VACCINES, DOG_VACCINES, GROOM_CYCLES, RECALL_WEEKS, foodDaysLeft } from '../lib/pantry'
import { useStore } from '../store'
import type { FoodStock, TrainSession } from '../lib/types'
import { DayPick } from './DayPick'

const MEALS = [
  { key: '朝餐', label: '🌅 朝餐' },
  { key: '晚餐', label: '🌙 晚餐' },
]
const AMOUNTS = ['食晒', '一半', '唔食']

export function Life({ onAsk }: { onAsk: (text: string) => void }) {
  const store = useStore()
  const { db, active } = store
  const [started, setStarted] = useState<number | null>(null)
  const [clock, setClock] = useState(0)
  const [foodQuery, setFoodQuery] = useState('')
  const [bagKg, setBagKg] = useState('15')
  const [daily, setDaily] = useState('220')
  const [tone, setTone] = useState(8000)
  const audio = useRef<{ ctx: AudioContext; osc: OscillatorNode } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [attempts, setAttempts] = useState(10)
  const [successes, setSuccesses] = useState(7)
  const [note, setNote] = useState('')
  const [day, setDay] = useState<'today' | 'yesterday'>('today')

  useEffect(() => {
    if (started === null) return
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [started])

  useEffect(() => () => stopWhistle(), [])

  if (!active) return null
  const now = new Date()
  const stock = db.foodStocks[active.id] as FoodStock | undefined
  const left = stock ? foodDaysLeft(stock, now) : null
  const found = lookupFood(foodQuery, String(active.species))
  const weekStart = formatDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6))
  const weekMinutes = db.records.filter((row) => row.petId === active.id && row.type === 'walk' && row.date >= weekStart).reduce((sum, row) => sum + (row.value ?? 0), 0)
  const goal = active.species === 'dog' ? 315 : 0
  const elapsed = started === null ? 0 : Math.max(0, Math.floor(((clock || Date.now()) - started) / 1000))
  const sessions = (db.sessions as TrainSession[]).filter((row) => row.petId === active.id)
  const week = RECALL_WEEKS.find((item) => sessions.filter((row) => row.week === item.week).length < 3)?.week ?? 4
  const missed = missedMeals(active, db)
  const recordDate = day === 'yesterday' ? yesterdayDate(now) : formatDate(now)

  return (
    <div data-testid="life-tab">
      <section className="card">
        <DayPick value={day} onChange={setDay} testId="life-day" />
        <p className="muted">兩餐、護理、散步同召回都可以補尋日。</p>
      </section>
      {missed ? (
        <section className="banner alert">
          連續兩餐唔食。
          <button className="btn" type="button" onClick={() => onAsk(`${active.name} 連續兩餐唔食，食慾同精神點算？`)}>問助手分析</button>
        </section>
      ) : null}
      <section className="card">
        <h2>兩餐打卡</h2>
        {MEALS.map((meal) => (
          <div key={meal.key} className="slot">
            <strong>{meal.label}</strong>
            <div className="row">
              {AMOUNTS.map((amount) => (
                <button key={amount} className="btn secondary" type="button" onClick={() => store.addRecord({ type: 'food', note: `${meal.key}：${amount}`, value: amount === '食晒' ? 100 : amount === '一半' ? 50 : 0, unit: '%', date: recordDate })}>{amount}</button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section className="card stack">
        <h2>糧倉</h2>
        {left !== null ? <p>仲夠食大約 <strong>{left}</strong> 日{left <= 10 ? '，記得買糧' : ''}。</p> : <p className="muted">未入袋糧。</p>}
        <label>袋重（kg）<input value={bagKg} onChange={(event) => setBagKg(event.target.value)} inputMode="decimal" /></label>
        <label>每日幾多克<input value={daily} onChange={(event) => setDaily(event.target.value)} inputMode="decimal" /></label>
        <button className="btn" type="button" onClick={() => store.setFoodStock(active.id, { bagG: Math.round(Number(bagKg) * 1000) || 0, dailyG: Number(daily) || 0, startDate: formatDate(now) })}>今日開袋</button>
      </section>
      <section className="card">
        <h2>護理週期</h2>
        {GROOM_CYCLES.map((item) => {
          const last = db.records.filter((row) => row.petId === active.id && row.type === 'groom' && (row.note ?? '').includes(item.name)).sort((a, b) => b.date.localeCompare(a.date))[0]
          const age = last ? daysSince(last.date, now) : null
          const due = age !== null && age >= item.cycle
          return (
            <div className="slot" key={item.name}>
              <div>
                <strong>{item.icon} {item.name}</strong>
                <div className={due ? 'due-text' : 'muted'}>{last ? `${age} 日前 · 每 ${item.cycle} 日` : `未打卡 · 每 ${item.cycle} 日`}</div>
              </div>
              <button className="btn secondary" type="button" onClick={() => store.addRecord({ type: 'groom', note: item.name, date: recordDate })}>打卡</button>
            </div>
          )
        })}
      </section>
      <section className="card stack">
        <h2>食唔食得？</h2>
        <input value={foodQuery} onChange={(event) => setFoodQuery(event.target.value)} placeholder="輸入食物，例如：提子、雞肉、百合" />
        {foodQuery.trim() && found ? <p className={found.level === 'toxic' ? 'banner alert' : 'banner'}>{found.emoji} {found.itemName}：{found.title}<br />{found.note}</p> : null}
        {foodQuery.trim() && !found ? <button className="btn secondary" type="button" onClick={() => onAsk(`${active.name} 食得 ${foodQuery} 嗎？`)}>資料庫冇呢樣 — 去助手問</button> : null}
      </section>
      <section className="card">
        <h2>散步</h2>
        {started === null ? <button className="btn" type="button" onClick={() => setStarted(Date.now())}>開始散步</button> : (
          <button className="btn" type="button" onClick={() => {
            const minutes = Math.max(1, Math.round((Date.now() - started) / 60000))
            store.addRecord({ type: 'walk', value: minutes, unit: '分鐘', note: '散步', date: recordDate })
            setStarted(null)
          }}>完成（{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}）</button>
        )}
        {goal > 0 ? <p className="muted">今週運動量 {weekMinutes}/{goal} 分鐘</p> : null}
        {goal > 0 ? <div className="bar"><div style={{ width: `${Math.min(100, Math.round((weekMinutes / goal) * 100))}%` }} /></div> : null}
      </section>
      <section className="card stack" data-testid="recall">
        <h2>召回訓練</h2>
        <p>{RECALL_WEEKS[week - 1].title}：{RECALL_WEEKS[week - 1].desc}</p>
        <label>哨聲音調 {tone} Hz<input type="range" min={4000} max={12000} value={tone} onChange={(event) => { const value = Number(event.target.value); setTone(value); if (audio.current) audio.current.osc.frequency.value = value }} /></label>
        <button className="btn secondary" type="button" onClick={() => playing ? stopWhistle() : startWhistle()}>{playing ? '停哨' : '召回哨'}</button>
        <label>嘗試<input inputMode="numeric" value={attempts} onChange={(event) => setAttempts(Number(event.target.value) || 0)} /></label>
        <label>成功<input inputMode="numeric" value={successes} onChange={(event) => setSuccesses(Number(event.target.value) || 0)} /></label>
        <label>備註<input value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <button className="btn" type="button" onClick={() => { store.addSession({ petId: active.id, week, attempts, successes: Math.min(successes, attempts), note, date: recordDate }); setNote('') }}>記低今次</button>
        {RECALL_WEEKS.map((item) => {
          const rows = sessions.filter((row) => row.week === item.week)
          const tries = rows.reduce((sum, row) => sum + row.attempts, 0)
          const wins = rows.reduce((sum, row) => sum + row.successes, 0)
          return <p key={item.week} className="muted">第 {item.week} 週 {rows.length} 次{tries ? ` · 成功率 ${Math.round((wins / tries) * 100)}%` : ''}</p>
        })}
        <p className="muted">疫苗快揀喺醫療頁：{active.species === 'cat' ? CAT_VACCINES[0] : DOG_VACCINES[0]}。</p>
      </section>
    </div>
  )

  function startWhistle() {
    if (audio.current) return
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    gain.gain.value = 0.12
    osc.type = 'sine'
    osc.frequency.value = tone
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    audio.current = { ctx, osc }
    setPlaying(true)
  }

  function stopWhistle() {
    if (!audio.current) return
    try { audio.current.osc.stop(); audio.current.ctx.close() } catch { /* already stopped */ }
    audio.current = null
    setPlaying(false)
  }
}
