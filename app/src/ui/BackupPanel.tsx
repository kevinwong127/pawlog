import { useState } from 'react'
import { backupFilename, createBackup, mergeBackup, parseBackup, realPetCount } from '../lib/backup'
import type { PawDB } from '../lib/types'

export function BackupPanel({ db, onApply }: { db: PawDB; onApply: (next: PawDB) => void }) {
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<PawDB | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [chosenName, setChosenName] = useState('')
  const real = realPetCount(db)

  return (
    <section className="card stack" data-testid="full-backup">
      <h2>完整備份</h2>
      <p className="muted">試點換機，或者之後搬去正式版，用呢個檔。第 1 版備份包含寵物、藥物時間、健康記錄、開支、疫苗、個案、保險、儲備金、糧倉、相片同其他欄位。CSV 只係試算表。Gemini key 唔會放喺檔案入面。</p>
      <button
        className="btn"
        type="button"
        data-testid="export-backup"
        onClick={() => {
          const backup = createBackup(db)
          const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = backupFilename()
          anchor.click()
          URL.revokeObjectURL(url)
          setMessage(`已下載完整備份（第 ${backup.schemaVersion} 版）。`)
        }}
      >下載完整備份</button>
      <p className="muted">讀取備份檔</p>
      <label className="btn secondary file-pick">
        選擇備份檔
        <input
          data-testid="import-backup"
          type="file"
          accept="application/json,.json,.pawlog.json"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            setPending(null)
            setConfirmReplace(false)
            if (!file) return
            setChosenName(file.name)
            const parsed = parseBackup(await file.text())
            if (!parsed.ok) {
              setMessage(parsed.reason)
              return
            }
            setPending(parsed.db)
            setMessage(`讀到 ${parsed.db.pets.length} 隻寵物。未寫入。請揀合併定取代。`)
          }}
        />
      </label>
      <p className="muted">{chosenName ? `已選：${chosenName}` : '未選擇檔案'}</p>
      {pending ? (
        <div className="stack">
          <p>備份入面：{pending.pets.map((pet) => pet.name).join('、') || '冇寵物'}</p>
          <button className="btn" type="button" data-testid="merge-backup" onClick={() => { onApply(mergeBackup(db, pending)); setPending(null); setMessage(real > 0 ? '已合併。原本嘅真實寵物仍然喺度。' : '已載入備份。') }}>合併：保留而家嘅寵物，再加備份</button>
          <label><input type="checkbox" checked={confirmReplace} onChange={(event) => setConfirmReplace(event.target.checked)} /> 我確認取代而家嘅資料{real > 0 ? '，包括真實寵物' : ''}</label>
          <button className="btn danger" type="button" data-testid="replace-backup" disabled={!confirmReplace} onClick={() => { onApply(pending); setPending(null); setConfirmReplace(false); setMessage('已用備份取代呢部機嘅資料。') }}>取代而家嘅資料</button>
          {real > 0 ? <p className="muted">未剔確認之前，唔會洗走你而家嘅真實寵物。</p> : <p className="muted">空白檔案都可以讀取備份。取代之前都要先確認。</p>}
        </div>
      ) : null}
      {message ? <p>{message}</p> : null}
    </section>
  )
}
