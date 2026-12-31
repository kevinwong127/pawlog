import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { AppTab } from './lib/catalog'
import { nextUpcoming, openDoseAlerts } from './lib/meds'
import { readNotifyLog, registerWorker, scheduleUpcoming, setDueBadge, showMedNotification, notifyPermission, writeNotifyLog } from './lib/notify'
import { decodeShare, type Snapshot } from './lib/share'
import { saveAi } from './lib/storage'
import { hasAcceptedCurrentTerms, loadTermsAcceptance, saveTermsAcceptance } from './lib/terms'
import { careGapDays, markGapReminderShown, shouldShowGapReminder } from './lib/missingLogs'
import { submitSharedConsent } from './admin/cloud'
import { useStore } from './store'
import { AdminApp, isAdminHash } from './admin/AdminApp'
import { listAnnouncements, loadRuntime } from './admin/cloud'
import { sharedConfigured } from './admin/firebaseConfig'
import { activeAnnouncements, type Announcement } from './admin/logic'
import { loadPublic, visibleAnnouncements } from './admin/store'
import { Assistant } from './ui/Assistant'
import { Health } from './ui/Health'
import { Home } from './ui/Home'
import { Life } from './ui/Life'
import { Money } from './ui/Money'
import { Profile } from './ui/Profile'
import { SearchSheet } from './ui/SearchSheet'
import { ShareView } from './ui/ShareView'
import { ConsentGate } from './ui/ConsentGate'
import { Welcome } from './ui/Welcome'

type Tab = AppTab

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'home', label: '首頁', icon: <IconHome /> },
  { id: 'health', label: '醫療', icon: <IconPulse /> },
  { id: 'assistant', label: '助手', icon: <IconChat /> },
  { id: 'life', label: '生活', icon: <IconPaw /> },
  { id: 'money', label: '記帳', icon: <IconCoin /> },
  { id: 'profile', label: '檔案', icon: <IconPerson /> },
]

function IconHome() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" /></svg>
}
function IconPulse() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M3 12h4l2-5 4 10 2-5h6" /></svg>
}
function IconChat() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" /></svg>
}
function IconPaw() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="8" r="2" fill="currentColor" /><circle cx="12" cy="6" r="2" fill="currentColor" /><circle cx="17" cy="8" r="2" fill="currentColor" /><path fill="currentColor" d="M8 13c.8 2.2 2.2 3.5 4 3.5s3.2-1.3 4-3.5c-1.2-.8-2.6-1.2-4-1.2s-2.8.4-4 1.2Z" /></svg>
}
function IconCoin() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path stroke="currentColor" strokeWidth="2" d="M3 10h18" /></svg>
}
function IconPerson() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3" fill="currentColor" /><path fill="currentColor" d="M6 19c1.2-3 3.2-4.5 6-4.5S16.8 16 18 19v1H6v-1Z" /></svg>
}

export function App() {
  const { ok, db, active } = useStore()
  const [tab, setTab] = useState<Tab>('home')
  const [notifyReady, setNotifyReady] = useState(() => notifyPermission() === 'granted')
  const [tick, setTick] = useState(0)
  const [search, setSearch] = useState(false)
  const [share, setShare] = useState<Snapshot | null>(null)
  const [draft, setDraft] = useState('')
  const [admin, setAdmin] = useState(() => isAdminHash())
  const [notice, setNotice] = useState(() => loadPublic(localStorage))
  const [remoteNotes, setRemoteNotes] = useState<Announcement[] | null>(null)
  const [agreed, setAgreed] = useState(() => hasAcceptedCurrentTerms(localStorage))
  const [gapNotice, setGapNotice] = useState(false)

  useEffect(() => {
    if (!agreed) return
    const acceptance = loadTermsAcceptance(localStorage)
    if (acceptance) void submitSharedConsent(acceptance)
  }, [agreed])

  useEffect(() => {
    if (!agreed || !ok || !active) return
    if (!shouldShowGapReminder(active, db)) {
      setGapNotice(false)
      return
    }
    setGapNotice(true)
    markGapReminderShown(active, db)
  }, [agreed, ok, active, db])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const key = params.get('key')
    if (key && key.length > 10) {
      saveAi(localStorage, key)
      params.delete('key')
      const query = params.toString()
      window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash)
    }
    registerWorker()
    if (!isAdminHash()) decodeShare(window.location.hash).then((found) => { if (found) setShare(found) })
    const onHash = () => setAdmin(isAdminHash())
    window.addEventListener('hashchange', onHash)
    if (sharedConfigured()) {
      void loadRuntime().then((remote) => { if (remote) setNotice(remote) })
      void listAnnouncements().then((items) => { if (items) setRemoteNotes(items) })
    }
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const scan = useCallback(async () => {
    const alerts = openDoseAlerts(db)
    await setDueBadge(alerts.length)
    if (notifyPermission() !== 'granted') {
      setNotifyReady(false)
      return
    }
    setNotifyReady(true)
    const log = readNotifyLog()
    for (const alert of alerts) {
      const tag = `${alert.slot.date}:${alert.pet.id}:${alert.slot.time}`
      if (log.includes(tag)) continue
      log.push(tag)
      writeNotifyLog(log)
      const names = alert.slot.meds.map((med) => `${med.name}${med.dose ? ` ${med.dose}` : ''}`).join('＋')
      const title = `💊 ${alert.pet.name} ${alert.slot.label}`
      const hint = alert.slot.state === 'missed' ? '已超過三小時未打卡' : alert.slot.state === 'late' ? '已遲咗，而家打卡仍會記低' : '食完記得打卡'
      const body = `${alert.slot.time}・${names}。${hint}。`
      const shown = await showMedNotification(title, body, tag)
      if (!shown) setNotifyReady(false)
    }
    const upcoming = nextUpcoming(db)
    if (upcoming) {
      const schedTag = `sched-${upcoming.slot.date}:${upcoming.pet.id}:${upcoming.slot.time}`
      if (!log.includes(schedTag)) {
        const scheduled = await scheduleUpcoming(`💊 ${upcoming.pet.name} ${upcoming.slot.label}`, `${upcoming.slot.time} 記得打卡`, schedTag, upcoming.when)
        if (scheduled) {
          log.push(schedTag)
          writeNotifyLog(log)
        }
      }
    }
  }, [db])

  useEffect(() => {
    scan()
    const timer = window.setInterval(() => { scan(); setTick((value) => value + 1) }, 20000)
    const onVisible = () => { if (document.visibilityState === 'visible') scan() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', scan)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', scan)
    }
  }, [scan])

  if (admin) {
    return <AdminApp onExit={() => { window.location.hash = ''; setAdmin(false) }} />
  }
  if (!agreed) {
    return <ConsentGate onAgree={() => {
      const acceptance = saveTermsAcceptance(localStorage)
      void submitSharedConsent(acceptance)
      setAgreed(true)
    }} />
  }
  if (notice.maintenance) {
    return (
      <main className="app">
        <section className="card stack">
          <p className="mast-kicker">智絆</p>
          <h1>暫停一陣</h1>
          <p>{notice.maintenanceMessage || '而家維護緊。紀錄同藥物仍然留喺呢部機。'}</p>
        </section>
      </main>
    )
  }
  const notices = remoteNotes ? activeAnnouncements(remoteNotes) : visibleAnnouncements(localStorage)

  if (!ok) {
    return <main className="app"><section className="banner alert">舊資料讀唔到。為免洗走你嘅寵物，我未有寫入任何嘢。請備份呢個瀏覽器嘅資料之後再試。</section></main>
  }
  if (share) {
    return <ShareView snapshot={share} onClose={() => { window.history.replaceState(null, '', window.location.pathname + window.location.search); setShare(null) }} />
  }
  const app = db.pets.length === 0 ? <Welcome /> : (
    <main className="app">
      <span style={{ display: 'none' }}>{tick}</span>
      <header className="mast no-print">
        <div>
          <p className="mast-kicker">智絆</p>
          <p className="mast-title">PawLog</p>
        </div>
        <button className="btn secondary" type="button" data-testid="open-search" onClick={() => setSearch(true)}>搜功能</button>
      </header>
      {notices.map((item) => <section className="banner" key={item.id}><strong>{item.title}</strong><p>{item.body}</p></section>)}
      {gapNotice && active ? (
        <section className="banner quiet" data-testid="gap-reminder">
          <strong>有幾日未記低</strong>
          <p>{active.name} 已經 {careGapDays(active, db)} 日未有照顧紀錄。得閒補返尋日或者今日一筆就得，唔使一次過補晒。</p>
          <button className="btn secondary" type="button" data-testid="gap-reminder-close" onClick={() => setGapNotice(false)}>知道喇</button>
        </section>
      ) : null}
      {search ? <SearchSheet onClose={() => setSearch(false)} onOpen={(next) => { setTab(next); setSearch(false) }} /> : null}
      {tab === 'home' ? <Home notifyReady={notifyReady} onOpenMeds={() => setTab('profile')} /> : null}
      {tab === 'health' ? <Health /> : null}
      {tab === 'assistant' ? <Assistant key={draft} initialQuestion={draft} /> : null}
      {tab === 'life' ? <Life onAsk={(text) => { setDraft(text); setTab('assistant') }} /> : null}
      {tab === 'money' ? <Money /> : null}
      {tab === 'profile' ? <Profile onNotify={scan} /> : null}
      <nav className="nav">
        {TABS.map((item) => (
          <button key={item.id} type="button" data-testid={`tab-${item.id}`} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
    </main>
  )
  return app
}
