import { useState } from 'react'
import { toCsv } from '../lib/pantry'
import { medTimes } from '../lib/meds'
import { resizeImage } from '../lib/photo'
import { askNotifyPermission, notifyPermission } from '../lib/notify'
import { buildSitterSnapshot, buildVetSnapshot, encodeShare } from '../lib/share'
import { isDemoPet, OWNER_PHONE_KEY, RECORD_LABEL, SPECIES, type Med, type Pet, type Species } from '../lib/types'
import { submitFeedback as submitLocalFeedback } from '../admin/AdminApp'
import { submitFeedback as submitSharedFeedback, submitPrivacy } from '../admin/cloud'
import { BackupPanel } from './BackupPanel'
import { loadAi, saveAi } from '../lib/storage'
import { PLATFORM_DISCLAIMER, TERMS_OF_USE } from '../lib/terms'
import { useStore } from '../store'
import { LegalDoc } from './LegalDoc'

export function Profile({ onNotify }: { onNotify: () => void }) {
  const { db, active, setActiveId, saveMeds, dismissDemo, addPet } = useStore()
  const [adding, setAdding] = useState(false)
  const [permission, setPermission] = useState(notifyPermission())
  const [name, setName] = useState('')
  const [species, setSpecies] = useState<Species>('dog')
  const [legal, setLegal] = useState<'terms' | 'disclaimer' | null>(null)

  if (legal === 'terms') return <LegalDoc title="使用條款" body={TERMS_OF_USE} onClose={() => setLegal(null)} />
  if (legal === 'disclaimer') return <LegalDoc title="平台免責聲明" body={PLATFORM_DISCLAIMER} onClose={() => setLegal(null)} />

  return (
    <div>
      <section className="card stack">
        <h2>寵物</h2>
        {db.pets.length > 1 ? (
          <label>而家睇緊
            <select value={active?.id ?? ''} onChange={(event) => setActiveId(event.target.value)}>
              {db.pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}{isDemoPet(pet) ? '（示範）' : ''}</option>)}
            </select>
          </label>
        ) : <p>{active?.name}</p>}
        {db.pets.some((pet) => isDemoPet(pet)) ? (
          <button className="btn danger" type="button" data-testid="dismiss-demo" onClick={dismissDemo}>清除示範，重新開始</button>
        ) : (
          <button className="btn secondary" type="button" onClick={() => setAdding((open) => !open)}>加一隻毛孩</button>
        )}
        {adding ? (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!name.trim()) return
              addPet({ name, species, conditions: [] })
              setName('')
              setAdding(false)
            }}
          >
            <label>名字<input value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label>種類
              <select value={species} onChange={(event) => setSpecies(event.target.value as Species)}>
                {SPECIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <button className="btn" type="submit">儲存</button>
          </form>
        ) : null}
      </section>

      {active ? <MedEditor key={active.id} pet={active} onSave={(meds) => saveMeds(active.id, meds)} /> : null}

      <Identity />
      <section className="card stack">
        <h2>通知</h2>
        <p className="muted">開 App、返到個畫面時會再檢查。支援定時通知嘅瀏覽器會嘗試排下一劑。iPhone 好多時冇準時系統通知，首頁橫額同藥物清單先算數。</p>
        <p>而家狀態：{permission === 'granted' ? '已允許' : permission === 'denied' ? '已拒絕' : permission === 'unsupported' ? '呢個瀏覽器冇通知' : '未問過'}</p>
        <button
          className="btn"
          type="button"
          data-testid="enable-notify"
          onClick={async () => {
            setPermission(await askNotifyPermission())
            onNotify()
          }}
        >開啟藥物通知</button>
      </section>

      {active?.insurance?.provider ? <section className="card"><h2>保險</h2><p>{String(active.insurance.provider)} {active.insurance.plan ?? ''}</p></section> : null}
      {active?.vetPhone ? <section className="card"><h2>獸醫</h2><p>{active.vetName} {active.vetPhone}</p></section> : null}
      <FeedbackBox />
      <AdvancedConnect />
      <p className="muted" style={{ marginTop: 12 }}>資料留喺呢部機。已經有嘅寵物唔會被更新洗走；淨係「示範」先可以一次過清除。</p>
      <section className="card stack">
        <h2>條款及聲明</h2>
        <p className="muted">同意之後仍可在此再閱讀使用條款及平台免責聲明。</p>
        <button className="btn secondary" type="button" data-testid="profile-terms" onClick={() => setLegal('terms')}>使用條款</button>
        <button className="btn secondary" type="button" data-testid="profile-disclaimer" onClick={() => setLegal('disclaimer')}>平台免責聲明</button>
      </section>
      <p className="recaptcha-note">
        本網站受 reCAPTCHA 保護，並適用 Google{' '}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">私隱政策</a>
        及
        <a href="https://policies.google.com/terms" target="_blank" rel="noreferrer">服務條款</a>
        。
      </p>
    </div>
  )
}

function FeedbackBox() {
  const [text, setText] = useState('')
  const [sent, setSent] = useState<'shared' | 'local' | ''>('')
  return (
    <form className="card stack" onSubmit={(event) => {
      event.preventDefault()
      if (!text.trim()) return
      void (async () => {
        submitLocalFeedback(text)
        const shared = await submitSharedFeedback(text)
        setText('')
        setSent(shared ? 'shared' : 'local')
      })()
    }}>
      <h2>意見</h2>
      <p className="muted">講吓邊度唔順手。唔使寫病歷，亦唔會附帶毛孩紀錄。</p>
      <label>想講嘅
        <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="例如：某個掣難撳" />
      </label>
      <button className="btn" type="submit">送出意見</button>
      <div className="row">
        <button className="btn secondary" type="button" onClick={() => void submitPrivacy('export')}>要求匯出</button>
        <button className="btn danger" type="button" onClick={() => void submitPrivacy('delete')}>要求刪除</button>
      </div>
      {sent === 'shared' ? <p>已交俾負責人。病歷冇一併送出。</p> : null}
      {sent === 'local' ? <p>已記低喺呢部機。病歷冇一併送出。</p> : null}
    </form>
  )
}

function AdvancedConnect() {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState('')
  const saved = loadAi(localStorage)
  if (!open) {
    return <button className="btn quiet" type="button" onClick={() => setOpen(true)}>進階</button>
  }
  return (
    <form
      className="card stack"
      onSubmit={(event) => {
        event.preventDefault()
        const value = draft.trim()
        if (value.length < 10) {
          setNote('太短，未有儲存')
          return
        }
        saveAi(localStorage, value)
        setDraft('')
        setNote('已儲存。一般用戶唔使填。')
      }}
    >
      <h2>進階</h2>
      <p className="muted">試點負責人先用。連線資料只留喺呢部機，唔會放入備份。一般用戶唔使填。</p>
      {saved ? <p className="muted">已有連線（尾碼 {saved.apiKey.slice(-4)}）。</p> : null}
      <label>連線碼<input type="password" autoComplete="off" value={draft} onChange={(event) => setDraft(event.target.value)} /></label>
      <div className="row">
        <button className="btn secondary" type="submit">儲存</button>
        {saved ? <button className="btn danger" type="button" onClick={() => { saveAi(localStorage, null); setNote('已移除。') }}>移除</button> : null}
        <button className="btn quiet" type="button" onClick={() => setOpen(false)}>收起</button>
      </div>
      {note ? <p>{note}</p> : null}
    </form>
  )
}

function Identity() {
  const { db, active, updatePet, replaceDb } = useStore()
  const [link, setLink] = useState('')
  const [phone, setPhone] = useState(() => localStorage.getItem(OWNER_PHONE_KEY) ?? '')
  const [note, setNote] = useState('請跟返平時份量')
  if (!active) return null
  const download = (filename: string, body: string) => {
    const blob = new Blob([body], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.click()
    URL.revokeObjectURL(url)
  }
  return (
    <>
      <form className="card stack" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); updatePet(active.id, { chipNo: String(data.get('chip') ?? ''), licenseNo: String(data.get('license') ?? ''), colorMarkings: String(data.get('color') ?? ''), allergies: String(data.get('allergy') ?? ''), neutered: data.get('neutered') === 'on', vetName: String(data.get('vet') ?? ''), vetPhone: String(data.get('vet-phone') ?? ''), breed: String(data.get('breed') ?? '') }) }}>
        <h2>證件及醫療資料</h2>
        <PhotoField pet={active} onPhoto={(photo) => updatePet(active.id, { photo, cartoons: undefined })} />
        <label>品種<input name="breed" defaultValue={active.breed ?? ''} /></label>
        <label>晶片號<input name="chip" defaultValue={String(active.chipNo ?? '')} /></label>
        <label>狗牌/註冊證號<input name="license" defaultValue={String(active.licenseNo ?? '')} /></label>
        <label>毛色特徵<input name="color" defaultValue={String(active.colorMarkings ?? '')} /></label>
        <label>過敏史<input name="allergy" defaultValue={String(active.allergies ?? '')} /></label>
        <label>獸醫<input name="vet" defaultValue={String(active.vetName ?? '')} /></label>
        <label>獸醫電話<input name="vet-phone" defaultValue={String(active.vetPhone ?? '')} /></label>
        <label><input name="neutered" type="checkbox" defaultChecked={Boolean(active.neutered)} /> 已絕育</label>
        <button className="btn" type="submit">儲存資料</button>
      </form>
      <section className="card stack">
        <h2>快照連結</h2>
        <p className="muted">資料喺條 link 入面，唔經伺服器。對方打開就睇到唯讀摘要。</p>
        <label>你嘅電話（走失卡同保姆 link）<input value={phone} onChange={(event) => { setPhone(event.target.value); localStorage.setItem(OWNER_PHONE_KEY, event.target.value) }} /></label>
        <label>保姆備註<input value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <div className="row">
          <button className="btn" type="button" onClick={async () => setLink(await encodeShare(buildVetSnapshot(active, db)))}>醫院 link</button>
          <button className="btn secondary" type="button" onClick={async () => setLink(await encodeShare(buildSitterSnapshot(active, db, phone, note)))}>保姆 link</button>
        </div>
        {link ? <p><a href={link}>{link}</a></p> : null}
        {link ? <button className="btn" type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(link)}`, '_blank', 'noopener')}>WhatsApp 呢條 link</button> : null}
      </section>
      <section className="card print-sheet" data-testid="lost-poster">
        <h2>走失協尋卡</h2>
        {active.photo ? <img className="poster-photo" src={String(active.photo)} alt="" /> : null}
        <p><strong>{active.emoji} {active.name}</strong> 走失</p>
        <p>特徵：{active.colorMarkings || '未填'}</p>
        <p>晶片：{active.chipNo || '未填'}　牌：{active.licenseNo || '未填'}</p>
        <p>聯絡：{phone || '未填電話'}</p>
        <button className="btn no-print" type="button" onClick={() => window.print()}>列印／分享</button>
      </section>
      <BackupPanel db={db} onApply={replaceDb} />
      <section className="card row">
        <button className="btn secondary" type="button" onClick={() => download(`${active.name}-健康.csv`, toCsv(['日期', '時間', '類型', '數值', '單位', '備註'], db.records.filter((row) => row.petId === active.id).map((row) => [row.date, row.time ?? '', RECORD_LABEL[row.type] ?? row.type, String(row.value ?? ''), row.unit ?? '', row.note ?? ''])))}>匯出健康記錄</button>
        <button className="btn secondary" type="button" onClick={() => download(`${active.name}-開支.csv`, toCsv(['日期', '分類', '金額', '備註'], db.expenses.filter((row) => row.petId === active.id).map((row) => [row.date, row.category ?? '', String(row.amount), row.note ?? ''])))}>匯出開支</button>
      </section>
    </>
  )
}

function PhotoField({ pet, onPhoto }: { pet: Pet; onPhoto: (photo: string) => void }) {
  return (
    <label>相片
      {pet.photo ? <img className="poster-photo" src={String(pet.photo)} alt="" /> : null}
      <input type="file" accept="image/*" onChange={async (event) => {
        const file = event.target.files?.[0]
        if (!file) return
        const data = await resizeImage(file, 480, 0.75)
        onPhoto(`data:image/jpeg;base64,${data}`)
      }} />
    </label>
  )
}

function MedEditor({ pet, onSave }: { pet: Pet; onSave: (meds: Med[]) => void }) {
  const [meds, setMeds] = useState<Med[]>(() => pet.meds.map((med) => ({ ...med, times: medTimes(med) })))
  return (
    <section className="card stack">
      <h2>藥物時間表</h2>
      <p className="muted">寫藥名、劑量同時間（08:00）。舊檔案如果只標咗朝或晚，會當成 08:00 同 20:00。</p>
      {meds.map((med, index) => (
        <div className="med-edit stack" key={med.id}>
          <label>藥名<input value={med.name} onChange={(event) => patch(index, { name: event.target.value })} /></label>
          <label>劑量<input value={med.dose ?? ''} onChange={(event) => patch(index, { dose: event.target.value })} placeholder="例如 ½ 粒" /></label>
          <label>時間（逗號分隔）
            <input value={(med.times ?? []).join(', ')} onChange={(event) => patch(index, { times: event.target.value.split(/[,，\s]+/).filter(Boolean) })} />
          </label>
          <button className="btn danger" type="button" onClick={() => setMeds(meds.filter((_, item) => item !== index))}>刪除呢隻藥</button>
        </div>
      ))}
      <div className="row">
        <button className="btn secondary" type="button" onClick={() => setMeds([...meds, { id: `med-${Date.now()}`, name: '', dose: '', times: ['08:00'], remind: true }])}>加藥</button>
        <button className="btn" type="button" onClick={() => onSave(meds.filter((med) => med.name.trim()))}>儲存時間表</button>
      </div>
    </section>
  )

  function patch(index: number, next: Partial<Med>) {
    setMeds(meds.map((med, item) => (item === index ? { ...med, ...next } : med)))
  }
}
