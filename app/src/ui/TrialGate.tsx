import { useEffect, useState, type ReactNode } from 'react'
import { redeemCode, storedTrial } from '../admin/cloud'
import { sharedConfigured } from '../admin/firebaseConfig'

const REASON: Record<string, string> = {
  missing: '呢個試用碼唔存在。',
  paused: '呢個試用碼已暫停。紀錄仍然留喺呢部機。',
  expired: '呢個試用碼已過期。紀錄仍然留喺呢部機。',
  full: '呢個試用碼已用滿裝置。',
  offline: '暫時核對唔到試用碼。',
}

export function TrialGate({ children }: { children: ReactNode }) {
  const [code, setCode] = useState('')
  const [phase, setPhase] = useState<'check' | 'ask' | 'block' | 'open' | 'local'>(sharedConfigured() ? 'check' : 'local')
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!sharedConfigured()) return
    const saved = storedTrial()
    if (!saved) {
      setPhase('ask')
      return
    }
    void redeemCode(saved.code).then((result) => {
      if (result.ok) setPhase('open')
      else if (result.reason === 'offline') setPhase('local')
      else {
        setReason(REASON[result.reason] ?? '試用碼未可用。')
        setPhase('block')
      }
    })
  }, [])

  if (phase === 'local' || phase === 'open') return <>{children}</>
  if (phase === 'check') return <main className="app"><p className="muted">核對試用碼…</p></main>
  return (
    <main className="app">
      <section className="card stack">
        <p className="mast-kicker">智絆</p>
        <h1>試用碼</h1>
        <p className="muted">公司試點要用負責人發嘅碼。毛孩紀錄唔會上傳。</p>
        {reason ? <p className="banner alert">{reason}</p> : null}
        <form className="stack" onSubmit={async (event) => {
          event.preventDefault()
          let result
          try {
            result = await redeemCode(code)
          } catch {
            setPhase('local')
            return
          }
          if (result.ok) setPhase('open')
          else if (result.reason === 'offline') setPhase('local')
          else setReason(REASON[result.reason] ?? '試用碼未可用。')
        }}>
          <label>試用碼<input value={code} onChange={(event) => setCode(event.target.value)} autoCapitalize="characters" /></label>
          <button className="btn" type="submit">開始</button>
        </form>
        {phase === 'block' ? <button className="btn secondary" type="button" onClick={() => { setPhase('ask'); setReason('') }}>換一個碼</button> : null}
      </section>
    </main>
  )
}
