import { useState } from 'react'
import { searchCatalog, type AppTab } from '../lib/catalog'

export function SearchSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (tab: AppTab) => void }) {
  const [query, setQuery] = useState('')
  const sections = searchCatalog(query)
  return (
    <section className="card" data-testid="feature-search">
      <div className="pet-head">
        <h2>搜功能</h2>
        <button className="btn secondary" type="button" onClick={onClose}>關閉</button>
      </div>
      <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜功能，例如：糧倉、疫苗、走失" />
      {sections.map((section) => (
        <div key={section.id}>
          <h3>{section.icon} {section.title}</h3>
          <p className="muted">{section.intro}</p>
          {section.items.map((entry) => (
            <button key={entry.name} className="choice" type="button" onClick={() => onOpen(entry.tab)}>
              <strong>{entry.name}</strong>
              <span>{entry.how}</span>
            </button>
          ))}
        </div>
      ))}
      {sections.length === 0 ? <p>搵唔到。試吓「藥物」「記帳」「助手」。</p> : null}
    </section>
  )
}
