import { useState } from 'react'
import { formatDate } from '../lib/dates'
import { estimateClaim } from '../lib/pantry'
import { useStore } from '../store'
import type { Fund } from '../lib/types'

const CATEGORIES = ['糧食', '醫療', '美容', '玩具', '日用品', '保險', '其他']

export function Money() {
  const { db, active, addExpense, deleteExpense, setFund, addSavings, setInsurance } = useStore()
  const [category, setCategory] = useState('醫療')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [target, setTarget] = useState('100000')
  const [saveAmount, setSaveAmount] = useState('1000')
  const [provider, setProvider] = useState('')
  const [plan, setPlan] = useState('')
  const [limit, setLimit] = useState('50000')
  const [copay, setCopay] = useState('30')
  const [renewal, setRenewal] = useState('')
  const [bill, setBill] = useState('')
  if (!active) return null
  const month = formatDate(new Date()).slice(0, 7)
  const rows = db.expenses.filter((row) => row.petId === active.id && row.date.startsWith(month))
  const total = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)
  const byCategory = CATEGORIES.map((name) => ({ name, amount: rows.filter((row) => row.category === name).reduce((sum, row) => sum + row.amount, 0) })).filter((row) => row.amount > 0)
  const max = Math.max(1, ...byCategory.map((row) => row.amount))
  const fund = (db.funds[active.id] as Fund | undefined) ?? { target: 100000, saved: 0 }
  const insurance = active.insurance
  const claim = estimateClaim(Number(bill) || 0, Number(insurance?.copayPct ?? copay) || 0)

  return (
    <div data-testid="money-tab">
      <section className="card">
        <h2>今個月</h2>
        <p className="score">HK$ {total}</p>
        {byCategory.map((row) => (
          <div key={row.name} className="log">
            <span>{row.name}</span>
            <span style={{ flex: 1 }}><span className="bar"><span style={{ width: `${Math.round((row.amount / max) * 100)}%` }} /></span></span>
            <span>{row.amount}</span>
          </div>
        ))}
      </section>
      <form className="card stack" onSubmit={(event) => { event.preventDefault(); const value = Number(amount); if (!(value > 0)) return; addExpense({ category, amount: value, note }); setAmount(''); setNote('') }}>
        <h2>記一筆</h2>
        <label>分類
          <select value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
        </label>
        <label>金額<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <label>備註<input value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <button className="btn" type="submit">記低</button>
        {rows.slice(0, 8).map((row) => (
          <div className="log" key={row.id}><span>{row.date.slice(5)} {row.category} {row.note}</span><button type="button" className="btn secondary" onClick={() => deleteExpense(row.id)}>刪</button></div>
        ))}
      </form>
      <section className="card stack">
        <h2>醫療儲備金</h2>
        <p>已儲 HK$ {fund.saved} / {fund.target}</p>
        <div className="bar"><div style={{ width: `${Math.min(100, Math.round((fund.saved / Math.max(fund.target, 1)) * 100))}%` }} /></div>
        <label>目標<input value={target} onChange={(event) => setTarget(event.target.value)} /></label>
        <button className="btn secondary" type="button" onClick={() => setFund(active.id, { target: Number(target) || fund.target, saved: fund.saved })}>更新目標</button>
        <label>今次儲<input value={saveAmount} onChange={(event) => setSaveAmount(event.target.value)} /></label>
        <button className="btn" type="button" onClick={() => addSavings(active.id, Number(saveAmount) || 0)}>儲一筆</button>
      </section>
      <form className="card stack" onSubmit={(event) => { event.preventDefault(); setInsurance(active.id, { provider, plan, annualLimit: Number(limit) || 0, copayPct: Number(copay) || 0, renewal }) }}>
        <h2>寵物保險</h2>
        {insurance?.provider ? <p>{insurance.provider} {insurance.plan} · 自費 {insurance.copayPct ?? 0}% · 續保 {insurance.renewal ?? '未填'}</p> : null}
        <label>公司<input value={provider} onChange={(event) => setProvider(event.target.value)} placeholder="例如 OneDegree" /></label>
        <label>計劃<input value={plan} onChange={(event) => setPlan(event.target.value)} /></label>
        <label>每年保障額<input value={limit} onChange={(event) => setLimit(event.target.value)} /></label>
        <label>自費 %<input value={copay} onChange={(event) => setCopay(event.target.value)} /></label>
        <label>續保日<input type="date" value={renewal} onChange={(event) => setRenewal(event.target.value)} /></label>
        <button className="btn" type="submit">儲存保單</button>
        <h2>理賠估算</h2>
        <label>今次獸醫單 HK$<input value={bill} onChange={(event) => setBill(event.target.value)} /></label>
        <p>預計賠 HK$ {claim.payout} · 自己畀 HK$ {claim.selfPay}</p>
      </form>
    </div>
  )
}
