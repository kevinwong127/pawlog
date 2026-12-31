import { useState } from 'react'
import { PLATFORM_DISCLAIMER, TERMS_OF_USE, TERMS_VERSION } from '../lib/terms'
import { LegalDoc } from './LegalDoc'

export function ConsentGate({ onAgree }: { onAgree: () => void }) {
  const [checked, setChecked] = useState(false)
  const [doc, setDoc] = useState<'terms' | 'disclaimer' | null>(null)

  if (doc === 'terms') {
    return (
      <main className="app">
        <LegalDoc title="使用條款" body={TERMS_OF_USE} onClose={() => setDoc(null)} />
      </main>
    )
  }
  if (doc === 'disclaimer') {
    return (
      <main className="app">
        <LegalDoc title="平台免責聲明" body={PLATFORM_DISCLAIMER} onClose={() => setDoc(null)} />
      </main>
    )
  }

  return (
    <main className="app consent" data-testid="consent-gate">
      <header className="hero">
        <p className="mast-kicker">智絆 Pawlog</p>
        <h1>登記前請同意</h1>
        <p>請先閱讀使用條款及平台免責聲明。未同意之前，不能登記或使用本應用。</p>
      </header>
      <section className="card stack">
        <p>本應用是試用中的寵物照顧紀錄及資訊工具，不是獸醫服務，也不能取代持牌獸醫。助手、相片及語音結果可能有錯。你須自行負責毛孩照顧、所作決定、輸入資料及備份。</p>
        <p className="muted">條款版本 {TERMS_VERSION}</p>
        <div className="row">
          <button className="btn secondary" type="button" data-testid="open-terms" onClick={() => setDoc('terms')}>閱讀使用條款</button>
          <button className="btn secondary" type="button" data-testid="open-disclaimer" onClick={() => setDoc('disclaimer')}>閱讀平台免責聲明</button>
        </div>
      </section>
      <section className="card consent-docs">
        <h2>使用條款</h2>
        <pre className="legal-body">{TERMS_OF_USE}</pre>
        <h2>平台免責聲明</h2>
        <pre className="legal-body">{PLATFORM_DISCLAIMER}</pre>
      </section>
      <div className="consent-actions">
        <label className="consent-check">
          <input data-testid="consent-check" type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
          <span>我已閱讀並同意《使用條款》及《平台免責聲明》。</span>
        </label>
        <button className="btn" type="button" data-testid="consent-agree" disabled={!checked} onClick={() => { if (checked) onAgree() }}>同意並繼續</button>
      </div>
    </main>
  )
}
