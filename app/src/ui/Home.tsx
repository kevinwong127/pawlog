import { useEffect, useState } from 'react'
import { cartoonFailed, cartoonKey, cartoonNote, cartoonsReady, drawPetCartoons, shrinkCartoon } from '../lib/cartoon'
import { ageLabel, formatDate } from '../lib/dates'
import { MIMMY_TIPS } from '../lib/demo'
import { punctuality, recentSlots, slotStateLabel, todaySlots, type SlotView } from '../lib/meds'
import { reminderCoveredByMissingCard, yesterdayDate } from '../lib/missingLogs'
import { smartReminders } from '../lib/reminders'
import { recentValues } from '../lib/stats'
import { homeTheme, petPhoto, sceneLabels } from '../lib/theme'
import { loadAi } from '../lib/storage'
import { isDemoPet, speciesMeta, type Pet } from '../lib/types'
import { useStore } from '../store'
import dogPortrait from '../assets/dog-portrait.png'
import dogScene from '../assets/dog-scene.png'
import dogPeekRich from '../assets/dog-peek-rich.png'
import dogTile0 from '../assets/dog-tile-0.png'
import dogTile1 from '../assets/dog-tile-1.png'
import dogTile2 from '../assets/dog-tile-2.png'
import dogTile3 from '../assets/dog-tile-3.png'
import catPeek from '../assets/cat-peek.png'
import catPortrait from '../assets/cat-portrait.png'
import catScene from '../assets/cat-scene.png'
import catTile0 from '../assets/cat-tile-0.png'
import catTile1 from '../assets/cat-tile-1.png'
import catTile2 from '../assets/cat-tile-2.png'
import catTile3 from '../assets/cat-tile-3.png'
import pawMark from '../assets/paw.png'
import bow from '../assets/deco-bow.png'
import sun from '../assets/deco-sun.png'
import hat from '../assets/deco-hat.png'
import laurel from '../assets/deco-laurel.png'
import propsStrip from '../assets/deco-props.png'
import toys from '../assets/deco-toys.png'
import leaf0 from '../assets/deco-leaf-0.png'
import leaf1 from '../assets/deco-leaf-1.png'
import leaf2 from '../assets/deco-leaf-2.png'
import leaf3 from '../assets/deco-leaf-3.png'
import leaf4 from '../assets/deco-leaf-4.png'
import leaf5 from '../assets/deco-leaf-5.png'
import { Trend } from './Chart'
import { DayPick } from './DayPick'
import { MissingToday } from './MissingToday'
import { PetWall } from './PetWall'
import { WeatherCard } from './WeatherCard'

const FACES = { dog: dogPortrait, cat: catPortrait } as const
const SCENE_ART = {
  dog: { banner: dogScene, tiles: [dogTile0, dogTile1, dogTile2, dogTile3] },
  cat: { banner: catScene, tiles: [catTile0, catTile1, catTile2, catTile3] },
} as const
const LEAVES = [
  { src: leaf0, className: 'a' },
  { src: leaf1, className: 'b' },
  { src: leaf2, className: 'c' },
  { src: leaf3, className: 'd' },
  { src: leaf4, className: 'e' },
  { src: leaf5, className: 'f' },
] as const

export function Home({ notifyReady, onOpenMeds }: { notifyReady: boolean; onOpenMeds: () => void }) {
  const { db, active, setActiveId, checkIn, dismissDemo, addRecord } = useStore()
  const [wall, setWall] = useState(false)
  const [quick, setQuick] = useState('')
  const [quickValue, setQuickValue] = useState('')
  const [quickDay, setQuickDay] = useState<'today' | 'yesterday'>('today')
  if (!active) return null
  const now = new Date()
  const today = todaySlots(db, active, now)
  const history = recentSlots(db, active, now, 6)
  const score = punctuality(db, active, now, 14)
  const attention = today.filter((slot) => !slot.logged && slot.state !== 'upcoming')
  const meta = speciesMeta(String(active.species))
  const weights = recentValues(db, active, 'weight', now, 120).map((row) => ({ date: row.date, value: row.value as number }))
  const breaths = recentValues(db, active, 'breath', now, 30).map((row) => ({ date: row.date, value: row.value as number }))
  const reminders = smartReminders(active, db, now).filter((line) => !reminderCoveredByMissingCard(line))

  if (wall) return <PetWall onClose={() => setWall(false)} />

  const latestWeight = weights.at(-1)?.value
  const latestBreath = breaths.at(-1)?.value
  const theme = homeTheme(active)
  const photo = petPhoto(active)

  return (
    <div>
      <div className="switcher">
        {db.pets.map((pet) => (
          <button key={pet.id} type="button" className={pet.id === active.id ? 'avatar on' : 'avatar'} onClick={() => setActiveId(pet.id)}>
            <span className="avatar-face"><PetFace pet={pet} /></span>
            <span className="avatar-name">{pet.name}</span>
          </button>
        ))}
        <button className="avatar add" type="button" data-testid="open-wall" onClick={() => setWall(true)}>
          <span className="avatar-face">＋</span>
          <span className="avatar-name">全部</span>
        </button>
      </div>
      {theme === 'dog' || theme === 'cat' ? <SceneBanner theme={theme} /> : null}
      {theme === 'photo' && photo ? <OwnPet pet={active} photo={photo} /> : null}
      <div className={theme === 'paw' ? 'pet-stage paw' : undefined}>
        {theme === 'paw' ? <img className="pet-hero paw" data-testid="pet-hero" data-art="paw" src={pawMark} alt="" /> : null}
        <section className="card" data-testid="punctuality">
        <p className="muted">{meta.label}{active.breed ? ` · ${active.breed}` : ''}{active.birthday ? ` · ${ageLabel(active.birthday, now)}` : ''}</p>
        <div className="pet-head">
          <h2>{active.name}</h2>
          {isDemoPet(active) ? <span className="tag">示範</span> : null}
        </div>
        <p className="score">{score.rate === null ? '—' : `${score.rate}%`}</p>
        <p className="muted">近 14 日準時率。前後 30 分鐘內打卡先算準時。</p>
        {score.rate !== null ? <p>{score.punctual} 次準時 · {score.late} 次遲 · {score.missed} 次錯過（共 {score.decided} 次）</p> : <p>未有足夠打卡記錄，唔會估準時率。</p>}
        <p>{active.conditions.length ? `長期病：${active.conditions.join('、')}` : '未有長期病記錄'}</p>
        {active.allergies ? <p className="muted">過敏：{String(active.allergies)}</p> : null}
        </section>
      </div>
      <WeatherCard />
      <MissingToday pet={active} db={db} now={now} />
      {theme === 'dog' || theme === 'cat' ? <SceneTiles theme={theme} /> : null}
      <div className="tiles">
        <article className="tile sand"><span>體重</span><strong>{latestWeight ?? '—'}</strong><small>{latestWeight ? 'kg' : '未有記錄'}</small></article>
        <article className="tile mist"><span>呼吸</span><strong>{latestBreath ?? '—'}</strong><small>{latestBreath ? '下/分鐘' : '未有記錄'}</small></article>
      </div>
      {reminders.length > 0 ? <section className="banner" data-testid="smart-reminders">{reminders.map((line) => <p key={line}>{line}</p>)}</section> : null}
      {isDemoPet(active) ? (
        <section className="banner" data-testid="demo-banner">
          <span className="tag">示範</span>
          {active.name === 'Mimmy' ? '呢隻係 Eric 嘅貓 Mimmy，有心臟病。樣本包括藥物、呼吸、體重同護理紀錄，方便你試用。清除之後先記你自己嘅毛孩，兩份資料唔會混埋。' : '呢隻係示範寵物，唔會同你自己嘅毛孩混埋。清除之後可以重新開始。'}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn danger" data-testid="dismiss-demo" onClick={dismissDemo}>清除示範，重新開始</button>
          </div>
        </section>
      ) : null}

      {attention.length > 0 ? (
        <section className="banner alert" data-testid="overdue-banner">
          <strong>有藥未打卡：</strong>
          {attention.map((slot) => `${slot.label} ${slot.time}（${slotStateLabel(slot)}）`).join('、')}
          。{notifyReady ? '通知已開，但都請以呢個橫額為準。' : '系統通知未必響到（尤其 iPhone）。就算冇彈通知，都請跟住呢度打卡。'}
        </section>
      ) : notifyReady ? null : (
        <section className="banner quiet">系統通知未開。藥物到期會顯示喺呢度同下面清單，唔使靠手機彈窗。</section>
      )}

      <section className="card">
        <h2>今日照顧建議</h2>
        <ul className="tips">
          {(isDemoPet(active) ? MIMMY_TIPS : careTips(active)).map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
      </section>

      <section className="card stack">
        <h2>快速記錄</h2>
        <div className="row">
          <button className="btn secondary" type="button" onClick={() => setQuick('breath')}>記呼吸</button>
          <button className="btn secondary" type="button" onClick={() => setQuick('weight')}>記體重</button>
          <button className="btn secondary" type="button" onClick={() => setQuick('poo')}>記便便</button>
        </div>
        {quick ? (
          <form className="stack" onSubmit={(event) => { event.preventDefault(); const numeric = Number(quickValue); if (quick !== 'poo' && !Number.isFinite(numeric)) return; addRecord({ type: quick, value: quick === 'poo' ? 1 : numeric, unit: quick === 'breath' ? '下/分鐘' : quick === 'weight' ? 'kg' : '次', note: quick === 'poo' ? quickValue : '', date: quickDay === 'yesterday' ? yesterdayDate(now) : formatDate(now) }); setQuick(''); setQuickValue('') }}>
            <DayPick value={quickDay} onChange={setQuickDay} testId="home-day" />
            <div className="row">
              <input value={quickValue} onChange={(event) => setQuickValue(event.target.value)} placeholder={quick === 'poo' ? '形狀顏色，例如條狀・啡色' : '數字'} />
              <button className="btn" type="submit">儲存</button>
            </div>
          </form>
        ) : null}
      </section>
      <section className="card" data-testid="med-checklist">
        <div className="pet-head">
          <h2>今日藥物</h2>
          <button className="btn secondary" onClick={onOpenMeds}>時間表</button>
        </div>
        {today.length === 0 ? <p className="muted">未設藥物時間。去時間表加藥名、劑量同時間。</p> : today.map((slot) => (
          <SlotRow key={slot.time} slot={slot} onCheckIn={() => checkIn(slot.time)} />
        ))}
      </section>

      <div className="row" style={{ marginTop: 12 }}>
        <span className="pill due">到期</span>
        <span className="pill taken">已食</span>
        <span className="pill late">遲咗／遲食</span>
        <span className="pill missed">錯過</span>
      </div>

      {history.length > 0 ? (
        <section className="card" data-testid="dose-history">
          <h2>近日打卡</h2>
          {history.map((slot) => (
            <div className="log" key={`${slot.date}-${slot.time}`}>
              <span>{slot.date.slice(5)} {slot.label} {slot.time}</span>
              <span className={`pill ${slot.state}`}>{slotStateLabel(slot)}</span>
            </div>
          ))}
        </section>
      ) : null}

      <Trend title="體重" unit="kg" points={weights} testId="weight-chart" />
      <Trend title="呼吸率" unit="下/分鐘" points={breaths} testId="breath-chart" />
    </div>
  )
}

function SceneBanner({ theme }: { theme: 'dog' | 'cat' }) {
  return (
    <div className="scene-banner" data-testid="scene-banner">
      <img className="scene" data-testid="pet-hero" data-art={theme} src={SCENE_ART[theme].banner} alt="" />
      {theme === 'dog' ? <img className="scene-peek" src={dogPeekRich} alt="" /> : null}
    </div>
  )
}

function SceneTiles({ theme }: { theme: 'dog' | 'cat' }) {
  const labels = sceneLabels(theme)
  return (
    <div className="scene-tiles" data-testid="scene-tiles">
      {labels.map((label, index) => (
        <figure key={label}>
          <img src={SCENE_ART[theme].tiles[index]} alt="" />
          <figcaption>{label}</figcaption>
        </figure>
      ))}
    </div>
  )
}

function OwnPet({ pet, photo }: { pet: Pet; photo: string }) {
  const { updatePet } = useStore()
  const ready = cartoonsReady(pet.cartoons, photo, pet.species)
  const failed = cartoonFailed(pet.cartoons, photo, pet.species)
  const [attempt, setAttempt] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (cartoonsReady(pet.cartoons, photo, pet.species)) {
      setNote('')
      return
    }
    if (cartoonFailed(pet.cartoons, photo, pet.species) && attempt === 0) {
      setNote(cartoonNote(null))
      return
    }
    const ai = loadAi(localStorage)
    let cancelled = false
    setBusy(true)
    setNote('畫緊你嘅毛孩…')
    void drawPetCartoons(ai?.apiKey ?? '', photo, pet.species)
      .then(async (drawn) => {
        const hero = await shrinkCartoon(drawn.hero ?? '')
        const scenes = []
        for (const scene of drawn.scenes) scenes.push({ ...scene, image: await shrinkCartoon(scene.image) })
        if (cancelled) return
        updatePet(pet.id, { cartoons: { photoKey: drawn.photoKey, hero, scenes, status: 'ready' } })
        setNote('')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        updatePet(pet.id, { cartoons: { photoKey: cartoonKey(photo, pet.species), scenes: [], status: 'failed' } })
        setNote(cartoonNote(error))
      })
      .finally(() => {
        if (!cancelled) setBusy(false)
      })
    return () => {
      cancelled = true
    }
    // updatePet always writes through the latest store, so it is safe to keep this run stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, pet.cartoons, pet.id, pet.species, photo])

  if (ready?.hero) {
    return (
      <section className="own-theme" data-testid="own-theme" data-cartoons="ready">
        <div className="own-hero">
          {LEAVES.map((leaf) => <img key={leaf.className} className={`own-leaf ${leaf.className}`} src={leaf.src} alt="" />)}
          <img className="own-bow" src={bow} alt="" />
          <div className="own-frame">
            <img data-testid="pet-hero" data-art="cartoon" src={ready.hero} alt="" />
          </div>
        </div>
        <p className="own-kicker">自己毛孩</p>
        <h2 className="own-name">{pet.name}</h2>
        <div className="scene-tiles" data-testid="cartoon-scenes">
          {ready.scenes.map((scene) => (
            <figure key={scene.id}>
              <img src={scene.image} alt="" />
              <figcaption>{scene.label}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    )
  }

  const species = pet.species === 'dog' || pet.species === 'cat' ? pet.species : null
  return (
    <section className="own-theme" data-testid="own-theme" data-cartoons="photo">
      {note ? <p className="banner quiet" data-testid="cartoon-note">{note}</p> : null}
      {failed && !busy ? <button className="btn secondary" type="button" data-testid="cartoon-retry" onClick={() => setAttempt((value) => value + 1)}>再試一次</button> : null}
      <div className="own-hero">
        {LEAVES.map((leaf) => <img key={leaf.className} className={`own-leaf ${leaf.className}`} src={leaf.src} alt="" />)}
        <img className="own-bow" src={bow} alt="" />
        {species === 'dog' ? <img className="own-species" src={dogPeekRich} alt="" /> : null}
        {species === 'cat' ? <img className="own-species" src={catPeek} alt="" /> : null}
        <div className="own-frame">
          <img data-testid="pet-hero" data-art="photo" src={photo} alt="" />
        </div>
      </div>
      <p className="own-kicker">自己毛孩</p>
      <h2 className="own-name">{pet.name}</h2>
      <div className="polaroid-row">
        <img className="polaroid-sun" src={sun} alt="" />
        <div className="polaroid tilt-l"><img src={photo} alt="" /></div>
        <div className="polaroid tilt-c"><img src={photo} alt="" /></div>
        <div className="polaroid tilt-r"><img src={photo} alt="" /></div>
        <img className="polaroid-hat" src={hat} alt="" />
      </div>
      <img className="own-props" src={propsStrip} alt="" />
      <div className="memory-strip">
        <img className="shot" src={photo} alt="" />
        <img className="toys" src={toys} alt="" />
      </div>
      <div className="wreath">
        <img className="laurel" src={laurel} alt="" />
        <img className="wreath-photo" src={photo} alt="" />
      </div>
    </section>
  )
}

function PetFace({ pet }: { pet: Pet }) {
  const photo = petPhoto(pet)
  if (photo) return <img src={photo} alt="" />
  const theme = homeTheme(pet)
  if (theme === 'dog' || theme === 'cat') return <img src={FACES[theme]} alt="" />
  return pet.emoji ?? speciesMeta(String(pet.species)).emoji
}

function SlotRow({ slot, onCheckIn }: { slot: SlotView; onCheckIn: () => void }) {
  const canCheck = !slot.logged && slot.state !== 'upcoming'
  return (
    <div className="slot">
      <div>
        <strong>{slot.label} {slot.time}</strong>
        <div className="muted">{slot.meds.map((med) => `${med.name}${med.dose ? ` ${med.dose}` : ''}`).join('、')}</div>
      </div>
      <div className="row">
        <span className={`pill ${slot.state}`}>{slotStateLabel(slot)}</span>
        {canCheck ? <button className="btn good" onClick={onCheckIn}>已食</button> : null}
      </div>
    </div>
  )
}

function careTips(pet: { name: string; conditions: string[]; meds: { name: string }[]; allergies?: string }) {
  const tips = ['今日飲水、食慾、精神有冇同尋日唔同，寫低一筆就得。']
  if (pet.conditions.length) tips.push(`${pet.conditions.join('、')}要跟獸醫覆診計劃，唔好自己停藥。`)
  if (pet.meds.length) tips.push(`藥物跟時間表：${pet.meds.map((med) => med.name).join('、')}。`)
  if (pet.allergies) tips.push(`記得過敏：${pet.allergies}。`)
  return tips.slice(0, 3)
}
