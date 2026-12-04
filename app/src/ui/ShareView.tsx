import type { Snapshot } from '../lib/share'
import { chineseReport } from '../lib/share'

export function ShareView({ snapshot, onClose }: { snapshot: Snapshot; onClose: () => void }) {
  const pet = snapshot.pet
  return (
    <main className="app" data-testid="share-view">
      <header className="hero">
        <h1>{snapshot.t === 'sitter' ? '保姆摘要' : '醫院摘要'}</h1>
        <p>唯讀。資料喺呢條 link 入面，冇經過伺服器。</p>
      </header>
      <section className="card">
        <h2>{String(pet.emoji ?? '')} {String(pet.name ?? '')}</h2>
        <p>{String(pet.breed ?? '')} {String(pet.ageText ?? '')}</p>
        {pet.allergies ? <p className="banner alert">過敏：{String(pet.allergies)}</p> : null}
        {snapshot.mealNote ? <p>餵食：{snapshot.mealNote}</p> : null}
        {snapshot.sitterNote ? <p>備註：{snapshot.sitterNote}</p> : null}
        {snapshot.phone ? <p>聯絡：{snapshot.phone}</p> : null}
      </section>
      <pre className="card report">{chineseReport(snapshot)}</pre>
      <button className="btn" type="button" onClick={onClose}>返去我嘅 PawLog</button>
    </main>
  )
}
