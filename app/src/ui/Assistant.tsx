import { useEffect, useRef, useState } from 'react'
import { loadRuntime, recordSharedUsage, seatGate, storedTrial } from '../admin/cloud'
import { sharedConfigured } from '../admin/firebaseConfig'
import { capReached } from '../admin/logic'
import { appendUsage, loadPublic, loadUsage } from '../admin/store'
import { answerLocal, usesStoredAnswer } from '../lib/answer'
import { ASSISTANT_CHIP_CAPTION, assistantSuggestions } from '../lib/assistantChips'
import { LIVE_ANSWER_UNAVAILABLE } from '../lib/trialModel'
import { chatThread } from '../lib/chat'
import { askGemini, askGeminiImage, buildSystemPrompt, GeminiError } from '../lib/gemini'
import { askTrialPhoto, askTrialText } from '../lib/trialModel'
import { parsePhotoJson, PHOTO_PROMPT, resizeImage } from '../lib/photo'
import { loadAi } from '../lib/storage'
import { formatDate, uid } from '../lib/dates'
import { useStore } from '../store'
import type { ChatTurn } from '../lib/types'

interface SpeechRec {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: () => void
  onend: () => void
  start: () => void
}

export function Assistant({ initialQuestion = '' }: { initialQuestion?: string }) {
  const store = useStore()
  const { active, db } = store
  const [text, setText] = useState(initialQuestion)
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [hint, setHint] = useState('')
  const [guide, setGuide] = useState(0)
  const [symptom, setSymptom] = useState('嘔吐')
  const [since, setSince] = useState('今日')
  const [appetite, setAppetite] = useState('食少')
  const [photoCard, setPhotoCard] = useState<{ title: string; lines: string[]; apply: () => void } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const logEndRef = useRef<HTMLDivElement>(null)
  const pet = active
  const messages = pet ? chatThread(db, pet.id) : []
  const latestId = messages.at(-1)?.id ?? ''

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      logEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [latestId, busy, messages.length])

  if (!pet) return null
  const suggestions = assistantSuggestions(active.species)

  async function send(raw: string) {
    const question = raw.trim()
    if (!pet || !question || busy) return
    setText('')
    setBusy(true)
    const history = messages.map((turn) => ({ role: turn.role, text: turn.text }))
    let remoteGate: 'ok' | 'paused' | 'cap' = 'ok'
    try {
      remoteGate = sharedConfigured() ? await seatGate() : 'ok'
    } catch {
      remoteGate = 'ok'
    }
    const notice = (sharedConfigured() ? await loadRuntime() : null) ?? loadPublic(localStorage)
    const seat = storedTrial()
    const seatEvents = seat ? loadUsage(localStorage).filter((event) => event.seatId === seat.code || !event.seatId) : loadUsage(localStorage)
    const userTurn: ChatTurn = { id: uid('chat-'), petId: pet.id, role: 'user', text: question }
    const pending = [...messages, userTurn]
    if (notice.assistantPaused || remoteGate === 'paused') {
      store.saveChat(pet.id, pending)
      push(pending, '助手暫時暫停。紀錄、藥物同其他功能仍然用得。', {})
      appendUsage(localStorage, 'blocked')
      void recordSharedUsage('blocked')
      setBusy(false)
      return
    }
    if (remoteGate === 'cap' || capReached(seatEvents, notice.dailyCap)) {
      store.saveChat(pet.id, pending)
      push(pending, '今日助手用量已到上限。紀錄同藥物仍然用得，聽日可以再問。', {})
      appendUsage(localStorage, 'blocked')
      void recordSharedUsage('blocked')
      setBusy(false)
      return
    }
    const local = answerLocal(question, pet, db, new Date(), history)
    store.saveChat(pet.id, pending)
    const ai = loadAi(localStorage)
    try {
      if (usesStoredAnswer(local)) {
        push(pending, local.text, local)
        appendUsage(localStorage, local.emergency ? 'blocked' : 'answered')
        void recordSharedUsage(local.emergency ? 'blocked' : 'answered')
        return
      }
      const prompt = buildSystemPrompt(pet, db, question)
      const remote = ai
        ? await askGemini(ai.apiKey, prompt, question, fetch, history)
        : await askTrialText(prompt, question, history)
      push(pending, remote, local, remote)
      appendUsage(localStorage, 'answered')
      void recordSharedUsage('answered')
    } catch (error) {
      const message = local.emergency
        ? local.text
        : error instanceof GeminiError && error.message
          ? error.message
          : LIVE_ANSWER_UNAVAILABLE
      push(pending, message, local)
      appendUsage(localStorage, 'failed')
      void recordSharedUsage('failed')
    } finally {
      setBusy(false)
    }
  }

  function push(base: ChatTurn[], textOut: string, local: { emergency?: boolean; draft?: ChatTurn['draft'] }, archived = textOut) {
    if (!pet) return
    const message: ChatTurn = { id: uid('chat-'), petId: pet.id, role: 'assistant', text: textOut, emergency: local.emergency, draft: local.draft }
    store.recordExchange(pet.id, [...base, message], base[base.length - 1]?.text ?? '', archived)
  }

  async function readPhoto(file: File) {
    if (!pet) return
    const ai = loadAi(localStorage)
    setHint('')
    setBusy(true)
    try {
      const jpeg = await resizeImage(file)
      const raw = ai ? await askGeminiImage(ai.apiKey, PHOTO_PROMPT, jpeg) : await askTrialPhoto(PHOTO_PROMPT, jpeg)
      const parsed = parsePhotoJson(raw)
      if (!parsed) {
        setHint('睇唔清張相。試多一次，或者用文字講俾我聽。')
        return
      }
      const fields = parsed.fields
      if (parsed.type === 'poo') {
        setPhotoCard({ title: '確認便便記錄', lines: [`${fields.shape ?? ''}・${fields.color ?? ''}`, parsed.summary], apply: () => store.addRecord({ type: 'poo', value: 1, unit: '次', note: `${fields.shape ?? ''}・${fields.color ?? ''}` }) })
      } else if (parsed.type === 'weight') {
        setPhotoCard({ title: '確認體重', lines: [`${fields.kg ?? '?'} kg`, parsed.summary], apply: () => store.addRecord({ type: 'weight', value: Number(fields.kg) || undefined, unit: 'kg', note: parsed.summary }) })
      } else if (parsed.type === 'receipt') {
        const amount = Number(fields.amount) || 0
        setPhotoCard({ title: '確認記帳（收據）', lines: [`醫療・HK$ ${amount}`, String(fields.note ?? parsed.summary)], apply: () => store.addExpense({ amount, category: '醫療', note: String(fields.note ?? parsed.summary) }) })
      } else if (parsed.type === 'med') {
        setPhotoCard({ title: '加入藥物時間表', lines: [`${fields.name ?? ''} ${fields.dose ?? ''}`], apply: () => store.saveMeds(pet.id, [...pet.meds, { id: `med-${Date.now()}`, name: String(fields.name ?? '藥物'), dose: String(fields.dose ?? ''), morning: Boolean(fields.morning), night: Boolean(fields.night), remind: true }]) })
      } else if (parsed.type === 'vax') {
        const date = typeof fields.date === 'string' && fields.date ? fields.date : formatDate(new Date())
        const due = new Date(date)
        due.setFullYear(due.getFullYear() + 1)
        const nextDue = formatDate(due)
        setPhotoCard({ title: '加入疫苗記錄', lines: [String(fields.name ?? '疫苗'), `打咗 ${date}・下次 ${nextDue}`], apply: () => store.addVaccine({ petId: pet.id, name: String(fields.name ?? '疫苗'), date, nextDue }) })
      } else if (parsed.type === 'foodbag') {
        const kg = Number(fields.kg) || 0
        setPhotoCard({ title: '更新糧倉', lines: [`新糧 ${kg} kg，今日開始計`], apply: () => store.setFoodStock(pet.id, { bagG: Math.round(kg * 1000), startDate: formatDate(new Date()), dailyG: Number((db.foodStocks[pet.id] as { dailyG?: number } | undefined)?.dailyG ?? 200) }) })
      } else {
        setHint(parsed.summary || '相入面冇見到可以入帳嘅資料。可以打字補充。')
      }
    } catch (error) {
      setHint(error instanceof GeminiError ? error.message : '睇唔清張相。試多一次，或者用文字講俾我聽。')
    } finally {
      setBusy(false)
    }
  }

  function listen() {
    const ctor = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition
    if (!ctor) {
      setHint('呢個瀏覽器未有語音輸入，可以直接打字。')
      return
    }
    setHint('')
    const rec = new ctor()
    rec.lang = 'zh-HK'
    rec.interimResults = true
    rec.continuous = false
    rec.onresult = (event) => {
      const said = Array.from(event.results).map((row) => row[0]?.transcript ?? '').join('')
      setText(said)
    }
    rec.onerror = () => setHint('聽唔到 — 檢查咪高峰權限再試')
    rec.onend = () => undefined
    rec.start()
  }

  return (
    <div className="assistant" data-testid="assistant">
      <section className="assistant-hero">
        <div className="pet-head">
          <div>
            <p className="mast-kicker">助手</p>
            <h2>{active.name} 嘅照顧助手</h2>
          </div>
          {messages.length > 0 && !confirmClear ? <button className="btn quiet" type="button" data-testid="clear-chat" onClick={() => setConfirmClear(true)}>清除對話</button> : null}
        </div>
        <p>照顧、飲食、行為同附近醫院都可以問。紀錄跟檔案，我唔會取代獸醫。</p>
        {confirmClear ? (
          <div className="row" style={{ marginTop: 8 }}>
            <p className="muted">只清除呢隻毛孩嘅對話，藥物同紀錄會留低。</p>
            <button className="btn danger" type="button" data-testid="confirm-clear-chat" onClick={() => { store.clearChat(pet.id); setConfirmClear(false) }}>清除</button>
            <button className="btn secondary" type="button" onClick={() => setConfirmClear(false)}>留低</button>
          </div>
        ) : null}
      </section>
      <div className="assistant-tools">
        <button className="btn secondary" type="button" onClick={() => fileRef.current?.click()}>影相</button>
        <button className="btn secondary" type="button" onClick={listen}>講嘢</button>
        <button className="btn secondary" type="button" onClick={() => setGuide((step) => step ? 0 : 1)}>引導問診</button>
      </div>
      <input ref={fileRef} hidden type="file" accept="image/*" capture="environment" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void readPhoto(file) }} />
      {hint ? <p className="banner" data-testid="assistant-hint">{hint}</p> : null}
      {guide > 0 ? (
        <section className="card stack">
          <h2>引導問診 {guide}/3</h2>
          {guide === 1 ? <label>咩事<select value={symptom} onChange={(event) => setSymptom(event.target.value)}>{['嘔吐', '肚瀉', '唔食', '皮膚', '呼吸', '跛行', '其他'].map((item) => <option key={item}>{item}</option>)}</select></label> : null}
          {guide === 2 ? <label>幾時開始<select value={since} onChange={(event) => setSince(event.target.value)}>{['今朝', '尋日', '幾日前'].map((item) => <option key={item}>{item}</option>)}</select></label> : null}
          {guide === 3 ? <label>食慾精神<select value={appetite} onChange={(event) => setAppetite(event.target.value)}>{['正常', '食少', '完全唔食', '好冇精神'].map((item) => <option key={item}>{item}</option>)}</select></label> : null}
          <button className="btn" type="button" onClick={() => { if (guide < 3) setGuide(guide + 1); else { setGuide(0); void send(`${pet.name}${since}開始${symptom}，食慾精神：${appetite}。點算？`) } }}>{guide < 3 ? '下一步' : '問助手'}</button>
        </section>
      ) : null}
      {photoCard ? (
        <section className="card" data-testid="photo-card">
          <h2>{photoCard.title}</h2>
          {photoCard.lines.map((line) => <p key={line}>{line}</p>)}
          <div className="row">
            <button className="btn" type="button" onClick={() => { photoCard.apply(); setPhotoCard(null) }}>確認寫入</button>
            <button className="btn secondary" type="button" onClick={() => setPhotoCard(null)}>唔寫</button>
          </div>
        </section>
      ) : null}
      <p className="assistant-label">可以咁問</p>
      <p className="assistant-caption" data-testid="assistant-chip-caption">{ASSISTANT_CHIP_CAPTION}</p>
      <div className="chips assistant-chips" data-testid="assistant-chips">
        {suggestions.map((item) => <button key={item} type="button" onClick={() => send(item)}>{item}</button>)}
      </div>
      <div className="assistant-log" data-testid="assistant-log">
        {messages.map((message) => (
          <article key={message.id} className={`bubble ${message.role} ${message.emergency ? 'emergency' : ''}`}>
            {message.text}
            {message.draft && !message.saved ? (
              <div className="row" style={{ marginTop: 8 }}>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    if (message.draft?.type === 'record' && message.draft.recordType) {
                      store.addRecord({ type: message.draft.recordType, value: message.draft.value, note: message.draft.note })
                    }
                    if (message.draft?.type === 'expense' && message.draft.amount) {
                      store.addExpense({ amount: message.draft.amount, category: message.draft.category ?? '其他', note: message.draft.note })
                    }
                    store.saveChat(pet.id, messages.map((item) => item.id === message.id ? { ...item, saved: true } : item))
                  }}
                >確認寫入</button>
              </div>
            ) : null}
            {message.saved ? <p className="muted">已寫入</p> : null}
          </article>
        ))}
        <div ref={logEndRef} className="assistant-log-end" data-testid="assistant-log-end" />
      </div>
      <form className="assistant-compose" onSubmit={(event) => { event.preventDefault(); send(text) }}>
        <label>問 {active.name}
          <textarea data-testid="assistant-input" value={text} onChange={(event) => setText(event.target.value)} placeholder="例如：灣仔有寵物醫院嗎？" />
        </label>
        <button className="btn" data-testid="assistant-send" type="submit" disabled={busy}>{busy ? '諗緊…' : '送出'}</button>
      </form>
    </div>
  )
}
