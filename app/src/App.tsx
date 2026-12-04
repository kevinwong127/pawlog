import { useCallback, useEffect, useState } from 'react'
import type { AppTab } from './lib/catalog'
import { nextUpcoming, openDoseAlerts } from './lib/meds'
import { readNotifyLog, registerWorker, scheduleUpcoming, setDueBadge, showMedNotification, notifyPermission, writeNotifyLog } from './lib/notify'
import { decodeShare, type Snapshot } from './lib/share'
import { saveAi } from './lib/storage'
import { useStore } from './store'
import { Assistant } from './ui/Assistant'
import { Health } from './ui/Health'
import { Home } from './ui/Home'
import { Life } from './ui/Life'
import { Money } from './ui/Money'
import { Profile } from './ui/Profile'
import { SearchSheet } from './ui/SearchSheet'
import { ShareView } from './ui/ShareView'
import { Welcome } from './ui/Welcome'

type Tab = AppTab

export function App() {
  const { ok, db } = useStore()
  const [tab, setTab] = useState<Tab>('home')
  const [notifyReady, setNotifyReady] = useState(() => notifyPermission() === 'granted')
  const [tick, setTick] = useState(0)
  const [search, setSearch] = useState(false)
  const [share, setShare] = useState<Snapshot | null>(null)
  const [draft, setDraft] = useState('')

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
    decodeShare(window.location.hash).then((found) => { if (found) setShare(found) })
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

  if (!ok) {
    return <main className="app"><section className="banner alert">舊資料讀唔到。為免洗走你嘅寵物，我未有寫入任何嘢。請備份呢個瀏覽器嘅資料之後再試。</section></main>
  }
  if (share) {
    return <ShareView snapshot={share} onClose={() => { window.history.replaceState(null, '', window.location.pathname + window.location.search); setShare(null) }} />
  }
  if (db.pets.length === 0) return <Welcome />

  return (
    <main className="app">
      <span style={{ display: 'none' }}>{tick}</span>
      <header className="mast no-print">
        <div>
          <p className="mast-kicker">智絆</p>
          <p className="mast-title">PawLog</p>
        </div>
        <button className="btn secondary" type="button" data-testid="open-search" onClick={() => setSearch(true)}>搜功能</button>
      </header>
      {search ? <SearchSheet onClose={() => setSearch(false)} onOpen={(next) => { setTab(next); setSearch(false) }} /> : null}
      {tab === 'home' ? <Home notifyReady={notifyReady} onOpenMeds={() => setTab('profile')} /> : null}
      {tab === 'health' ? <Health /> : null}
      {tab === 'assistant' ? <Assistant key={draft} initialQuestion={draft} /> : null}
      {tab === 'life' ? <Life onAsk={(text) => { setDraft(text); setTab('assistant') }} /> : null}
      {tab === 'money' ? <Money /> : null}
      {tab === 'profile' ? <Profile onNotify={scan} /> : null}
      <nav className="nav">
        {(['home', 'health', 'assistant', 'life', 'money', 'profile'] as const).map((id) => (
          <button key={id} type="button" data-testid={`tab-${id}`} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            {id === 'home' ? '首頁' : id === 'health' ? '醫療' : id === 'assistant' ? '助手' : id === 'life' ? '生活' : id === 'money' ? '記帳' : '檔案'}
          </button>
        ))}
      </nav>
    </main>
  )
}
