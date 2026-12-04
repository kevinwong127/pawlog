import { useState } from 'react'
import { answerLocal, type LocalReply } from '../lib/answer'
import { askGemini, buildSystemPrompt, GeminiError } from '../lib/gemini'
import { loadAi, saveAi } from '../lib/storage'
import { useStore } from '../store'

interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  text: string
  emergency?: boolean
  draft?: LocalReply['draft']
  saved?: boolean
}

let chatSeq = 1

export function Assistant() {
  const store = useStore()
  const { active, db } = store
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [showKey, setShowKey] = useState(false)
  const [keyDraft, setKeyDraft] = useState('')
  const [keyNote, setKeyNote] = useState('')
  const saved = loadAi(localStorage)

  if (!active) return null
  const pet = active
  const suggestions = [
    `${active.name} 食緊咩藥？要注意咩？`,
    '近幾日呼吸率點？',
    '今個月便便幾多次',
    '狗嘅心臘病有幾多種？',
    '佢而家張口呼吸，叫唔醒',
  ]

  async function send(raw: string) {
    const question = raw.trim()
    if (!question || busy) return
    setText('')
    setBusy(true)
    const local = answerLocal(question, pet, db)
    const next: ChatMessage[] = [...messages, { id: chatSeq++, role: 'user', text: question }]
    setMessages(next)
    const ai = loadAi(localStorage)
    try {
      if (!ai) {
        push(next, local.text, local)
        return
      }
      const remote = await askGemini(ai.apiKey, buildSystemPrompt(pet, db, question), question)
      const combined = local.emergency ? `${local.text}\n\n加強版補充（仍然唔係診斷）：\n${remote}` : remote
      push(next, combined, { ...local, text: combined })
    } catch (error) {
      const reason = error instanceof GeminiError ? error.message : '加強版暫時答唔到'
      push(next, `${reason}\n\n以下改用記錄助手，數字只來自檔案：\n${local.text}`, local)
    } finally {
      setBusy(false)
    }
  }

  function push(base: ChatMessage[], textOut: string, local: LocalReply) {
    const message: ChatMessage = { id: chatSeq++, role: 'assistant', text: textOut, emergency: local.emergency, draft: local.draft }
    setMessages([...base, message])
    store.rememberAnswer(base[base.length - 1]?.text ?? '', textOut)
  }

  return (
    <div data-testid="assistant">
      <section className="card">
        <div className="pet-head">
          <h2>助手 · {active.name}</h2>
          <button className="btn secondary" onClick={() => setShowKey((open) => !open)}>{saved ? '加強版已開' : '加強版'}</button>
        </div>
        <p className="muted">{saved ? `用緊你自己嘅 Gemini key（尾碼 ${saved.apiKey.slice(-4)}）。冇 key 都會用記錄助手。` : '而家係記錄助手，唔使貼 Gemini key。答案跟住呢隻毛孩嘅檔案，唔會估日記數字。'}</p>
      </section>
      {showKey ? (
        <form
          className="card stack"
          onSubmit={(event) => {
            event.preventDefault()
            const value = keyDraft.trim()
            if (value.length < 10) {
              setKeyNote('key 太短，未有儲存')
              return
            }
            saveAi(localStorage, value)
            setKeyDraft('')
            setKeyNote(`已儲存，尾碼 ${value.slice(-4)}。之後嘅問題會送去 Gemini，並且套用同一套安全規則。`)
          }}
        >
          <h2>加強版設定</h2>
          <p className="muted">key 只存呢部機，唔會寫入程式碼。可以喺 aistudio.google.com 申請你自己嘅 key。</p>
          <label>Gemini API key<input type="password" autoComplete="off" value={keyDraft} onChange={(event) => setKeyDraft(event.target.value)} /></label>
          <div className="row">
            <button className="btn" type="submit">儲存 key</button>
            {saved ? <button className="btn danger" type="button" onClick={() => { saveAi(localStorage, null); setKeyNote('已移除 key，改返記錄助手。') }}>移除</button> : null}
          </div>
          {keyNote ? <p>{keyNote}</p> : null}
        </form>
      ) : null}
      <div className="chips" style={{ marginTop: 12 }}>
        {suggestions.map((item) => <button key={item} type="button" onClick={() => send(item)}>{item}</button>)}
      </div>
      <div data-testid="assistant-log">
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
                    setMessages((current) => current.map((item) => item.id === message.id ? { ...item, saved: true } : item))
                  }}
                >確認寫入</button>
              </div>
            ) : null}
            {message.saved ? <p className="muted">已寫入</p> : null}
          </article>
        ))}
      </div>
      <form className="card stack" onSubmit={(event) => { event.preventDefault(); send(text) }}>
        <label>問 {active.name}
          <textarea data-testid="assistant-input" value={text} onChange={(event) => setText(event.target.value)} placeholder="例如：今個月便便幾多次" />
        </label>
        <button className="btn" data-testid="assistant-send" type="submit" disabled={busy}>{busy ? '諗緊…' : '送出'}</button>
      </form>
    </div>
  )
}
