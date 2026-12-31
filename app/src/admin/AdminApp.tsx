import { useEffect, useState } from 'react'
import {
  can,
  demoOverview,
  FEEDBACK_LABEL,
  feedbackRows,
  derivePassphrase,
  idleExpired,
  newSalt,
  openFeedbackCount,
  ROLE_LABEL,
  mergeTrialRoster,
  personExperience,
  summarizeUsage,
  verifyPassphrase,
  usageByPerson,
  userConsentRows,
  type AdminRole,
  type ConsentRecord,
  type FeedbackStatus,
  type UsageEvent,
} from './logic'
import { formatAcceptedAt, loadTermsAcceptance } from '../lib/terms'
import { sharedConfigured } from './firebaseConfig'
import { connectOwner, loadOwnerSnapshot, ownerReady, saveAnnouncement, saveRuntime, saveSeat, updateFeedback, updatePrivacy, updateSeat, type SharedConsent, type SharedFeedback, type SharedPrivacy } from './cloud'
import { plainText, type SeatRecord } from './trial'
import {
  APP_UPDATED,
  APP_VERSION,
  appendInbox,
  emptyAdmin,
  loadAdmin,
  loadInbox,
  loadSession,
  loadUsage,
  saveAdmin,
  saveSession,
  type AdminDb,
  type AdminSession,
  type TrialSeat,
} from './store'

type Section = 'overview' | 'users' | 'seats' | 'usage' | 'safety' | 'announce' | 'feedback' | 'version' | 'privacy' | 'access'

const NAV: { id: Section; label: string }[] = [
  { id: 'overview', label: '概況' },
  { id: 'users', label: '用戶名單' },
  { id: 'seats', label: '試用名單' },
  { id: 'usage', label: '助手用量' },
  { id: 'safety', label: '答案安全' },
  { id: 'announce', label: '公告' },
  { id: 'feedback', label: '意見' },
  { id: 'version', label: '版本' },
  { id: 'privacy', label: '私隱' },
  { id: 'access', label: '權限' },
]

export function isAdminHash(hash = window.location.hash) {
  return hash === '#/admin' || hash.startsWith('#/admin/')
}

export function AdminApp({ onExit }: { onExit: () => void }) {
  const [db, setDb] = useState(() => loadAdmin(localStorage))
  const [session, setSession] = useState<AdminSession | null>(() => loadSession(sessionStorage))
  const [section, setSection] = useState<Section>('overview')
  const [preview, setPreview] = useState(false)
  const [linked, setLinked] = useState(false)
  const [sharedEvents, setSharedEvents] = useState<UsageEvent[] | null>(null)
  const [sharedNotes, setSharedNotes] = useState<SharedFeedback[] | null>(null)
  const [sharedPrivacy, setSharedPrivacy] = useState<SharedPrivacy[] | null>(null)
  const [sharedConsents, setSharedConsents] = useState<SharedConsent[] | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  async function refreshShared() {
    if (!await ownerReady()) {
      setLinked(false)
      return
    }
    setLinked(true)
    const snapshot = await loadOwnerSnapshot()
    if (!snapshot) return
    setSharedEvents(snapshot.events)
    setSharedNotes(snapshot.notes)
    setSharedPrivacy(snapshot.privacy)
    setSharedConsents(snapshot.consents)
    if (!snapshot.seats) return
    const local = loadAdmin(localStorage)
    const merged = mergeTrialRoster(local.seats, snapshot.seats)
    saveAdmin(localStorage, { ...local, seats: merged })
    setDb({ ...local, seats: merged })
    const remoteCodes = new Set(snapshot.seats.map((seat) => seat.code))
    for (const seat of local.seats) {
      if (!remoteCodes.has(seat.code)) await saveSeat(asRecord(seat))
    }
  }

  useEffect(() => {
    if (!session) return
    void refreshShared()
  }, [session?.accountId])

  const account = db.accounts.find((item) => item.id === session?.accountId) ?? null
  const locked = !session || !account || idleExpired(session.lastActive, db.idleMinutes, now)

  function commit(next: AdminDb, action: string) {
    if (!session || session.role === 'support') return
    const stamped = {
      ...next,
      log: [{ id: `log-${Date.now()}`, at: new Date().toISOString(), actor: session.name, role: session.role, action }, ...next.log].slice(0, 200),
    }
    saveAdmin(localStorage, stamped)
    setDb(stamped)
    touch()
    void mirrorShared(stamped, action)
  }

  async function mirrorShared(next: AdminDb, action: string) {
    if (!sharedConfigured() || !await ownerReady()) return
    if (/助手|上限|維護/.test(action)) {
      await saveRuntime({ assistantPaused: next.assistantPaused, maintenance: next.maintenance, maintenanceMessage: next.maintenanceMessage, dailyCap: next.dailyCap, announcements: [] })
    }
    if (action.startsWith('新增試用')) {
      const seat = next.seats[0]
      if (seat) await saveSeat(asRecord(seat))
    }
    if (action.startsWith('暫停試用') || action.startsWith('啟用試用')) {
      const seat = next.seats.find((item) => action.endsWith(item.label))
      if (seat) await updateSeat(asRecord(seat), ['status'])
    }
    if (action.startsWith('發布公告')) {
      const item = next.announcements[0]
      if (item) await saveAnnouncement(item)
    }
  }

  function touch() {
    if (!session) return
    const next = { ...session, lastActive: Date.now() }
    saveSession(sessionStorage, next)
    setSession(next)
  }

  if (db.accounts.length === 0) return <Setup onReady={(next) => { setDb(next); setSession(loadSession(sessionStorage)) }} />
  if (locked || !session || !account) {
    return <Gate db={db} onEnter={(next) => { setSession(next); setNow(Date.now()) }} />
  }

  const role = session.role
  return (
    <main className="admin-app" data-testid="admin-app">
      <header className="admin-mast">
        <div>
          <p className="mast-kicker">智絆</p>
          <h1>管理</h1>
          <p className="muted">{linked ? '試用者嘅用量、同意紀錄、試用碼、公告同意見會集中顯示。毛孩病歷同對話唔會上傳。' : '管理鎖只係呢部機。未連接時睇唔到其他用戶。'}</p>
        </div>
        <div className="row">
          <span className="pill">{ROLE_LABEL[role]} · {session.name}</span>
          <button className="btn secondary" type="button" onClick={() => { saveSession(sessionStorage, null); setSession(null) }}>鎖上</button>
          <button className="btn quiet" type="button" onClick={onExit}>返回 App</button>
        </div>
      </header>
      {sharedConfigured() && !linked ? <OwnerLink name={session.name} onDone={() => { void refreshShared() }} /> : null}
      {linked ? <button className="btn secondary" type="button" data-testid="refresh-shared" onClick={() => void refreshShared()}>重新整理</button> : null}
      {!sharedConfigured() ? <p className="banner">共用試用未填網頁設定，其他用戶暫時未連上。</p> : null}
      <nav className="admin-nav">
        {NAV.map((item) => (
          <button key={item.id} type="button" className={section === item.id ? 'on' : ''} data-testid={`admin-${item.id}`} onClick={() => { setSection(item.id); touch() }}>{item.label}</button>
        ))}
      </nav>
      {section === 'overview' ? <Overview db={db} preview={preview} onPreview={setPreview} events={sharedEvents} notes={sharedNotes} linked={linked} /> : null}
      {section === 'users' ? <Users linked={linked} consents={sharedConsents} events={sharedEvents} /> : null}
      {section === 'seats' ? <Seats db={db} role={role} onSave={commit} linked={linked} events={sharedEvents} notes={sharedNotes} preview={preview} /> : null}
      {section === 'usage' ? <Usage db={db} role={role} onSave={commit} events={sharedEvents} linked={linked} /> : null}
      {section === 'safety' ? <Safety events={sharedEvents} /> : null}
      {section === 'announce' ? <Announcements db={db} role={role} onSave={commit} linked={linked} /> : null}
      {section === 'feedback' ? <Feedback db={db} role={role} onSave={commit} notes={sharedNotes} onNotes={setSharedNotes} /> : null}
      {section === 'version' ? <Version db={db} role={role} onSave={commit} linked={linked} /> : null}
      {section === 'privacy' ? <Privacy db={db} role={role} onSave={commit} requests={sharedPrivacy} onRequests={setSharedPrivacy} /> : null}
      {section === 'access' ? <Access db={db} role={role} onSave={commit} /> : null}
    </main>
  )
}

function Setup({ onReady }: { onReady: (db: AdminDb) => void }) {
  const [name, setName] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  return (
    <main className="admin-app">
      <section className="card stack">
        <p className="mast-kicker">智絆</p>
        <h1>建立管理入口</h1>
        <p className="muted">呢組密碼只係鎖呢部機，唔會變成同事帳戶。試用者唔使開管理入口。</p>
        <form className="stack" onSubmit={async (event) => {
          event.preventDefault()
          if (name.trim().length < 1 || pass.trim().length < 8) {
            setError('名稱要填，密碼至少 8 個字。')
            return
          }
          const salt = newSalt()
          const db = emptyAdmin()
          const account = { id: `adm-${Date.now()}`, name: name.trim(), role: 'owner' as const, salt, passHash: await derivePassphrase(pass.trim(), salt) }
          db.accounts = [account]
          db.log = [{ id: `log-${Date.now()}`, at: new Date().toISOString(), actor: account.name, role: 'owner', action: '建立管理入口' }]
          saveAdmin(localStorage, db)
          saveSession(sessionStorage, { accountId: account.id, name: account.name, role: 'owner', lastActive: Date.now() })
          onReady(loadAdmin(localStorage))
        }}>
          <label>你嘅名稱<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="username" /></label>
          <label>呢部機嘅密碼<input type="password" value={pass} onChange={(event) => setPass(event.target.value)} autoComplete="new-password" /></label>
          {error ? <p className="banner alert">{error}</p> : null}
          <button className="btn" type="submit">建立負責人</button>
        </form>
      </section>
    </main>
  )
}

function Gate({ db, onEnter }: { db: AdminDb; onEnter: (session: AdminSession) => void }) {
  const [name, setName] = useState(db.accounts[0]?.name ?? '')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  return (
    <main className="admin-app">
      <section className="card stack">
        <p className="mast-kicker">智絆</p>
        <h1>管理入口</h1>
        <p className="muted">閒置超過 {db.idleMinutes} 分鐘會鎖上。呢度唔係毛孩主人登入。</p>
        <form className="stack" onSubmit={async (event) => {
          event.preventDefault()
          const account = db.accounts.find((item) => item.name === name.trim())
          const checked = account ? await verifyPassphrase(pass, account.salt, account.passHash) : { ok: false, upgraded: null }
          if (!account || !checked.ok) {
            setError('名稱或密碼唔啱。')
            return
          }
          if (checked.upgraded) {
            saveAdmin(localStorage, { ...db, accounts: db.accounts.map((item) => item.id === account.id ? { ...item, passHash: checked.upgraded! } : item) })
          }
          const session = { accountId: account.id, name: account.name, role: account.role, lastActive: Date.now() }
          saveSession(sessionStorage, session)
          onEnter(session)
        }}>
          <label>名稱
            <select value={name} onChange={(event) => setName(event.target.value)}>
              {db.accounts.map((item) => <option key={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>密碼<input type="password" value={pass} onChange={(event) => setPass(event.target.value)} autoComplete="current-password" /></label>
          {error ? <p className="banner alert">{error}</p> : null}
          <button className="btn" type="submit">進入</button>
        </form>
      </section>
    </main>
  )
}

function Overview({ db, preview, onPreview, events, notes, linked }: { db: AdminDb; preview: boolean; onPreview: (value: boolean) => void; events: UsageEvent[] | null; notes: SharedFeedback[] | null; linked: boolean }) {
  const usage = summarizeUsage(events ?? loadUsage(localStorage))
  const open = linked ? openFeedbackCount(notes ?? []) : openFeedbackCount(feedbackRows(loadInbox(localStorage), db.feedback))
  const demo = demoOverview()
  return (
    <section>
      <h2>概況</h2>
      <p className="muted">{linked ? '今日使用者按裝置或舊邀請碼分開，唔係病歷。' : '未連上其他用戶。下面只計呢部機，唔會用示範數字充當真實使用。'}</p>
      {usage.todayCalls === 0 ? <p className="banner" data-testid="admin-empty">{linked ? '未有試用者用量。' : '未有用量。唔會用示範數字充當真實使用。'}</p> : null}
      {usage.alert ? <p className="banner alert">{usage.alert}</p> : null}
      <div className="admin-metrics">
        <Metric label="今日使用者" value={linked ? String(usage.todayUsers) : usage.thisBrowserUsed ? '呢部機 1' : '0'} />
        <Metric label="助手呼叫" value={String(usage.todayCalls)} />
        <Metric label="估計費用" value="未有連接" />
        <Metric label="失敗" value={String(usage.todayFailures)} />
        <Metric label="未完成意見" value={String(open)} />
      </div>
      <button className="btn secondary" type="button" data-testid="admin-preview" onClick={() => onPreview(!preview)}>{preview ? '收起示範版面' : '睇示範版面'}</button>
      {preview ? (
        <section className="card" data-testid="admin-demo">
          <p className="pill">示範</p>
          <p className="muted">以下係版面預覽，唔係真實用量，亦未有寫入紀錄。</p>
          {demo.alert ? <p className="banner alert">{demo.alert}</p> : null}
          <div className="admin-metrics">
            <Metric label="今日使用者（示範）" value={String(demo.todayUsers)} />
            <Metric label="助手呼叫（示範）" value={String(demo.calls)} />
            <Metric label="估計費用（示範）" value={`HK$ ${demo.costHkd}`} />
            <Metric label="失敗（示範）" value={String(demo.failures)} />
            <Metric label="未完成意見（示範）" value={String(demo.openFeedback)} />
          </div>
        </section>
      ) : null}
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>
}

function Users({ linked, consents, events }: { linked: boolean; consents: SharedConsent[] | null; events: UsageEvent[] | null }) {
  const local = loadTermsAcceptance(localStorage)
  const localRow: ConsentRecord = {
    seatId: 'local',
    label: '呢部機',
    agreed: Boolean(local),
    version: local?.version ?? '',
    acceptedAt: local?.acceptedAt ?? '',
  }
  const rows = linked
    ? userConsentRows(consents ?? [], events ?? [])
    : [localRow]
  return (
    <section className="stack" data-testid="admin-users">
      <h2>用戶名單</h2>
      <p className="muted">{linked ? '只顯示裝置或舊邀請碼、是否已同意、條款版本同時間。唔會顯示毛孩紀錄、相片或對話。' : '未連接其他用戶。下面只係呢部機的同意紀錄。連接之後先見到其他用戶有沒有同意。'}</p>
      {rows.length === 0 ? <p className="muted" data-testid="admin-users-empty">未有用戶同意紀錄。</p> : rows.map((row) => (
        <article className="card" key={row.seatId} data-testid="admin-user-row">
          <strong>{row.label}</strong>
          <p className="muted">{row.seatId.startsWith('PL-') ? `碼 ${row.seatId}` : row.seatId === 'local' ? '呢部機' : '按裝置分開'}</p>
          <p data-testid="admin-user-consent">{row.agreed ? '已同意' : '未見同意紀錄'}</p>
          {row.agreed ? <p>版本 {row.version || '未有'} · {row.acceptedAt ? formatAcceptedAt(row.acceptedAt) : '未有時間'}</p> : null}
        </article>
      ))}
    </section>
  )
}

function Seats({ db, role, onSave, linked, events, notes, preview }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void; linked: boolean; events: UsageEvent[] | null; notes: SharedFeedback[] | null; preview: boolean }) {
  const [label, setLabel] = useState('')
  const [expiresOn, setExpiresOn] = useState('2026-12-31')
  const [deviceLimit, setDeviceLimit] = useState(2)
  const allowed = can(role, 'seats')
  return (
    <section className="stack">
      <h2>試用名單</h2>
      <p className="muted">新同事唔使再輸入邀請碼。佢哋嘅用量同意見會喺「助手用量」按裝置分開，唔包含毛孩紀錄、相片或對話。下面嘅舊邀請碼仍然可以暫停。</p>
      <form className="card stack" onSubmit={(event) => {
        event.preventDefault()
        if (!allowed || !label.trim()) return
        const seat: TrialSeat = {
          id: `seat-${Date.now()}`,
          code: `PL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          label: label.trim(),
          status: 'enabled',
          expiresOn,
          deviceLimit,
        }
        onSave({ ...db, seats: [seat, ...db.seats] }, `新增試用 ${seat.label}`)
        setLabel('')
      }}>
        <label>稱呼（唔好寫病歷）<input value={label} onChange={(event) => setLabel(event.target.value)} /></label>
        <label>到期<input type="date" value={expiresOn} onChange={(event) => setExpiresOn(event.target.value)} /></label>
        <label>裝置上限<input type="number" min={1} max={5} value={deviceLimit} onChange={(event) => setDeviceLimit(Number(event.target.value) || 1)} /></label>
        <button className="btn" type="submit" disabled={!allowed}>產生邀請碼</button>
      </form>
      {preview ? (
        <article className="card" data-testid="seat-demo">
          <p className="pill">示範</p>
          <strong>同事 A（示範）</strong>
          <p>碼 PL-DEMO · 啟用 · 到期 2026-12-31 · 裝置上限 2</p>
          <p>最後使用：2026-12-16 09:15</p>
          <p>助手：今日 2 次 · 今個月 5 次 · 失敗 0 · 被擋 0</p>
          <p>體驗：某個掣難撳</p>
          <p className="muted">呢張卡只係版面，唔係真實試用者，亦未有寫入紀錄。</p>
        </article>
      ) : null}
      {db.seats.length === 0 && !preview ? <p className="muted">未有試用碼。</p> : db.seats.map((seat) => {
        const experience = personExperience(seat.code, events ?? [], notes ?? [])
        return (
        <article className="card" key={seat.id}>
          <strong>{seat.label}</strong>
          <p>碼 {seat.code} · {seat.status === 'enabled' ? '啟用' : '暫停'} · 到期 {seat.expiresOn} · 裝置上限 {seat.deviceLimit}{linked ? '' : '（未連接，暫時未套用到其他裝置）'}</p>
          <p>最後使用：{seat.lastUsedAt ? new Date(seat.lastUsedAt).toLocaleString('zh-HK') : '未用過'}</p>
          {linked ? (
            <>
              <p>助手：今日 {experience.today} 次 · 今個月 {experience.month} 次 · 失敗 {experience.failed} · 被擋 {experience.blocked}</p>
              <p>體驗：{experience.feedback.length ? experience.feedback.join('；') : '未有意見'}</p>
            </>
          ) : <p className="muted">連接後先見到呢個人的用量同體驗。</p>}
          <button className="btn secondary" type="button" disabled={!allowed} onClick={() => {
            const status = seat.status === 'enabled' ? 'paused' : 'enabled'
            onSave({ ...db, seats: db.seats.map((item) => item.id === seat.id ? { ...item, status } : item) }, `${status === 'paused' ? '暫停' : '啟用'}試用 ${seat.label}`)
          }}>{seat.status === 'enabled' ? '暫停' : '啟用'}</button>
        </article>
        )
      })}
    </section>
  )
}

function Usage({ db, role, onSave, events, linked }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void; events: UsageEvent[] | null; linked: boolean }) {
  const usage = summarizeUsage(events ?? loadUsage(localStorage))
  const people = usageByPerson(events ?? [])
  const allowed = can(role, 'pause')
  return (
    <section className="stack">
      <h2>助手用量</h2>
      <p className="muted">{linked ? '下面按裝置或舊邀請碼分開，唔會儲存問題、相片或毛孩紀錄。' : '未連上其他用戶，只計呢部機。新同事要等共用規則更新之後先會出現喺呢度。'}估計費用未有連接。暫停之後，紀錄同藥物仍然用得。</p>
      <div className="admin-metrics">
        <Metric label="今日呼叫" value={String(usage.todayCalls)} />
        <Metric label="今個月" value={String(usage.monthCalls)} />
        <Metric label="今日失敗" value={String(usage.todayFailures)} />
        <Metric label="估計費用" value="未有連接" />
      </div>
      {linked ? (people.length === 0 ? <p className="muted">未有試用者呼叫。</p> : people.map((person) => (
        <article className="card" key={person.seatId}>
          <strong>{person.label}</strong>
          <p className="muted">{person.seatId.startsWith('PL-') ? `碼 ${person.seatId}` : '未有邀請碼，按裝置分開'} · 今日 {person.today} · 今個月 {person.month} · 失敗 {person.failed} · 被擋 {person.blocked}</p>
        </article>
      ))) : null}
      <label className="card">{linked ? '每人每日上限（0 代表唔限，會套用到各試用者）' : '每人每日上限（0 代表唔限，未連接時只影響呢部機）'}
        <input type="number" min={0} value={db.dailyCap} disabled={!allowed} onChange={(event) => onSave({ ...db, dailyCap: Math.max(0, Number(event.target.value) || 0) }, '更新每日上限')} />
      </label>
      <button className="btn" type="button" disabled={!allowed} data-testid="pause-assistant" onClick={() => onSave({ ...db, assistantPaused: !db.assistantPaused }, db.assistantPaused ? '恢復助手' : '暫停助手')}>
        {db.assistantPaused ? '助手已暫停，撳此恢復' : '暫停助手'}
      </button>
    </section>
  )
}

function Safety({ events }: { events: UsageEvent[] | null }) {
  const usage = summarizeUsage(events ?? loadUsage(localStorage))
  return (
    <section className="stack">
      <h2>答案安全</h2>
      <p className="muted">只記類型同次數。預設唔會儲存對話內容、病歷或相片。</p>
      <div className="admin-metrics">
        <Metric label="今日被擋" value={String(usage.todayBlocked)} />
        <Metric label="今日失敗" value={String(usage.todayFailures)} />
        <Metric label="今個月失敗" value={String(usage.monthFailures)} />
      </div>
      {usage.alert ? <p className="banner alert">{usage.alert}</p> : <p className="muted">未有異常跳升。</p>}
    </section>
  )
}

function Announcements({ db, role, onSave, linked }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void; linked: boolean }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [startsAt, setStartsAt] = useState('2026-12-16T09:00')
  const [endsAt, setEndsAt] = useState('2026-12-16T18:00')
  const allowed = can(role, 'announce')
  return (
    <section className="stack">
      <h2>公告</h2>
      <p className="muted">{linked ? '生效期間會喺各試用者嘅 App 顯示。' : '未連接。連接後，生效期間會喺各試用者嘅 App 顯示。'}</p>
      <form className="card stack" onSubmit={(event) => {
        event.preventDefault()
        if (!allowed || !title.trim() || !body.trim()) return
        onSave({
          ...db,
          announcements: [{ id: `an-${Date.now()}`, title: plainText(title, 80), body: plainText(body, 500), startsAt, endsAt }, ...db.announcements],
        }, `發布公告 ${title.trim()}`)
        setTitle('')
        setBody('')
      }}>
        <label>標題<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>內容<textarea value={body} onChange={(event) => setBody(event.target.value)} /></label>
        <label>開始<input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
        <label>結束<input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label>
        <button className="btn" type="submit" disabled={!allowed}>發布</button>
      </form>
      {db.announcements.map((item) => (
        <article className="card" key={item.id}>
          <strong>{item.title}</strong>
          <p>{item.body}</p>
          <p className="muted">{item.startsAt.replace('T', ' ')} 至 {item.endsAt.replace('T', ' ')}</p>
          <button className="btn danger" type="button" disabled={!allowed} onClick={() => onSave({ ...db, announcements: db.announcements.filter((row) => row.id !== item.id) }, `移除公告 ${item.title}`)}>移除</button>
        </article>
      ))}
    </section>
  )
}

function Feedback({ db, role, onSave, notes, onNotes }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void; notes: SharedFeedback[] | null; onNotes: (rows: SharedFeedback[]) => void }) {
  const localRows = feedbackRows(loadInbox(localStorage), db.feedback)
  const rows = notes ?? localRows.map((row) => ({ ...row, seatId: '', label: '' }))
  const allowed = can(role, 'feedback')
  return (
    <section className="stack">
      <h2>意見</h2>
      <p className="muted">{notes ? '其他試用者喺檔案頁送出嘅意見。改狀態會存返去，唔會附帶病歷。' : '未連接其他用戶。下面只係呢部機交來嘅意見。'}</p>
      {rows.length === 0 ? <p data-testid="feedback-empty">未有意見。</p> : rows.map((row) => (
        <article className="card stack" key={row.id}>
          <p>{row.text}</p>
          <p className="muted">{row.label ? `${row.label} · ${row.seatId}` : '呢部機'} · {row.at ? new Date(row.at).toLocaleString('zh-HK') : ''}</p>
          <label>狀態
            <select value={row.status} disabled={!allowed} onChange={(event) => {
              const status = event.target.value as FeedbackStatus
              if (notes) {
                const next = notes.map((item) => item.id === row.id ? { ...item, status } : item)
                onNotes(next)
                void updateFeedback(row.id, status, row.note)
              } else {
                onSave({ ...db, feedback: { ...db.feedback, [row.id]: { status, note: row.note } } }, `意見改為${FEEDBACK_LABEL[status]}`)
              }
            }}>
              {(Object.keys(FEEDBACK_LABEL) as FeedbackStatus[]).map((status) => <option key={status} value={status}>{FEEDBACK_LABEL[status]}</option>)}
            </select>
          </label>
          <label>內部備註
            <input defaultValue={row.note} disabled={!allowed} onBlur={(event) => {
              if (event.target.value === row.note) return
              if (notes) {
                const next = notes.map((item) => item.id === row.id ? { ...item, note: event.target.value } : item)
                onNotes(next)
                void updateFeedback(row.id, row.status, event.target.value)
              } else {
                onSave({ ...db, feedback: { ...db.feedback, [row.id]: { status: row.status, note: event.target.value } } }, '更新意見備註')
              }
            }} />
          </label>
        </article>
      ))}
    </section>
  )
}

function Version({ db, role, onSave, linked }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void; linked: boolean }) {
  const allowed = can(role, 'maintenance')
  return (
    <section className="stack">
      <h2>版本同維護</h2>
      <p>而家版本 {APP_VERSION}</p>
      <p className="muted">最後更新 {APP_UPDATED}。{linked ? '維護模式會喺各試用者嘅 App 顯示。管理入口仍然入到。' : '未連接。連接後，維護句子會喺各試用者嘅 App 顯示。管理入口仍然入到。'}</p>
      <label>俾用家睇嘅句子
        <textarea value={db.maintenanceMessage} disabled={!allowed} onChange={(event) => onSave({ ...db, maintenanceMessage: event.target.value }, '更新維護句子')} />
      </label>
      <button className="btn" type="button" disabled={!allowed} data-testid="toggle-maintenance" onClick={() => onSave({ ...db, maintenance: !db.maintenance }, db.maintenance ? '結束維護' : '開始維護')}>
        {db.maintenance ? '維護中，撳此結束' : '開始維護'}
      </button>
    </section>
  )
}

function Privacy({ db, role, onSave, requests, onRequests }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void; requests: SharedPrivacy[] | null; onRequests: (rows: SharedPrivacy[]) => void }) {
  const allowed = can(role, 'privacy')
  const rows = requests ?? db.privacy.map((item) => ({ ...item, seatId: '' }))
  return (
    <section className="stack">
      <h2>私隱</h2>
      <p className="muted">{requests ? '試用者喺檔案頁提出嘅匯出或刪除會出現喺度。唔會打開病歷、相片或對話，亦唔會自動刪除佢部機嘅紀錄。' : '未連接其他用戶。下面只係呢部機記下嘅要求。'}</p>
      {requests ? null : (
        <div className="row">
          <button className="btn secondary" type="button" disabled={!allowed} onClick={() => onSave({ ...db, privacy: [{ id: `pr-${Date.now()}`, at: new Date().toISOString(), kind: 'export', status: 'queued', outcome: '' }, ...db.privacy] }, '排隊匯出要求')}>排隊匯出</button>
          <button className="btn danger" type="button" disabled={!allowed} onClick={() => onSave({ ...db, privacy: [{ id: `pr-${Date.now()}`, at: new Date().toISOString(), kind: 'delete', status: 'queued', outcome: '' }, ...db.privacy] }, '排隊刪除要求')}>排隊刪除</button>
        </div>
      )}
      {rows.length === 0 ? <p className="muted">未有要求。</p> : rows.map((item) => (
        <article className="card stack" key={item.id}>
          <strong>{item.kind === 'export' ? '匯出' : '刪除'} · {item.status === 'queued' ? '待處理' : item.status === 'done' ? '已完成' : '未能處理'}</strong>
          <p className="muted">{item.seatId || '呢部機'} · {new Date(item.at).toLocaleString('zh-HK')}</p>
          <label>結果
            <input defaultValue={item.outcome} disabled={!allowed} onBlur={(event) => {
              if (event.target.value === item.outcome) return
              const status = event.target.value ? 'done' as const : item.status
              if (requests) {
                onRequests(requests.map((row) => row.id === item.id ? { ...row, outcome: event.target.value, status } : row))
                void updatePrivacy(item.id, status, event.target.value)
              } else {
                onSave({
                  ...db,
                  privacy: db.privacy.map((row) => row.id === item.id ? { ...row, outcome: event.target.value, status } : row),
                }, `記錄${item.kind === 'export' ? '匯出' : '刪除'}結果`)
              }
            }} />
          </label>
        </article>
      ))}
    </section>
  )
}

function Access({ db, role, onSave }: { db: AdminDb; role: AdminRole; onSave: (db: AdminDb, action: string) => void }) {
  const policy = can(role, 'policy')
  return (
    <section className="stack">
      <h2>權限與操作紀錄</h2>
      <p className="muted">管理只係負責人自己用。閒置 {db.idleMinutes} 分鐘會鎖上。已有嘅本地帳戶會留低，唔會喺度新增同事。</p>
      <label>閒置分鐘
        <input type="number" min={5} max={120} value={db.idleMinutes} disabled={!policy} onChange={(event) => onSave({ ...db, idleMinutes: Math.min(120, Math.max(5, Number(event.target.value) || 15)) }, '更新閒置時間')} />
      </label>
      {db.accounts.map((item) => <p key={item.id}>{item.name} · {ROLE_LABEL[item.role]}</p>)}
      <h3>操作紀錄</h3>
      {db.log.length === 0 ? <p className="muted">未有紀錄。</p> : db.log.slice(0, 30).map((item) => (
        <p key={item.id} className="muted">{new Date(item.at).toLocaleString('zh-HK')} · {item.actor}（{ROLE_LABEL[item.role]}）· {item.action}</p>
      ))}
    </section>
  )
}

function OwnerLink({ name, onDone }: { name: string; onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  return (
    <form className="card stack" onSubmit={async (event) => {
      event.preventDefault()
      const result = await connectOwner(email.trim(), pass, name)
      if (result === 'failed' || result === 'unconfigured') setError('暫時連唔上共用試用。')
      else onDone()
    }}>
      <h2>連接試用數據</h2>
      <p className="muted">只係負責人一個帳戶，用來睇同控制其他用戶。試用者唔使開管理帳戶，亦唔使交病歷。</p>
      <label>電郵<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" /></label>
      <label>密碼<input type="password" value={pass} onChange={(event) => setPass(event.target.value)} autoComplete="current-password" /></label>
      {error ? <p className="banner alert">{error}</p> : null}
      <button className="btn" type="submit">連接</button>
    </form>
  )
}

function asRecord(seat: TrialSeat): SeatRecord {
  return { code: seat.code, label: seat.label, status: seat.status, expiresOn: seat.expiresOn, deviceLimit: seat.deviceLimit, devices: {}, lastUsedAt: seat.lastUsedAt ?? '', today: '', todayCount: 0 }
}

export function submitFeedback(text: string) {
  appendInbox(localStorage, plainText(text, 999))
}
