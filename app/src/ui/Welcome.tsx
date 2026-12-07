import { useState } from 'react'
import { useStore } from '../store'
import { SPECIES, type Species } from '../lib/types'
import { BackupPanel } from './BackupPanel'

export function Welcome({ initialCreate = false }: { initialCreate?: boolean }) {
  const { db, loadDemo, addPet, replaceDb } = useStore()
  const [create, setCreate] = useState(initialCreate)
  const [name, setName] = useState('')
  const [species, setSpecies] = useState<Species>('cat')
  const [breed, setBreed] = useState('')
  const [birthday, setBirthday] = useState('')
  const [sex, setSex] = useState<'female' | 'male' | ''>('')
  const [conditions, setConditions] = useState('')
  const [error, setError] = useState('')

  return (
    <main className="app welcome" data-testid="welcome">
      <header className="hero">
        <h1>智絆 PawLog</h1>
        <p>毛孩健康記錄、藥物提醒、家居護理參考。資料只留喺呢部機。</p>
      </header>
      {!create ? (
        <>
          <button className="card choice" data-testid="load-demo" onClick={() => loadDemo()}>
            <span className="choice-copy">
              <strong>試吓 Mimmy 示範</strong>
              <span>Eric 隻有心臟病嘅貓。預載藥物時間同劑量、呼吸同體重圖、近日護理紀錄。助手會跟住呢份示範記錄答，唔會估數字，而且會標明「示範」。</span>
            </span>
            <span className="choice-go">開始</span>
          </button>
          <button className="card choice" data-testid="load-dodo" onClick={() => loadDemo('dodo')}>
            <span className="choice-copy">
              <strong>試吓豆豆示範</strong>
              <span>健康柴犬樣本，有散步、體重同糧倉。同 Mimmy 一樣標明示範，唔會混入你自己嘅毛孩。</span>
            </span>
            <span className="choice-go">開始</span>
          </button>
          <BackupPanel db={db} onApply={replaceDb} />
          <button className="card choice" data-testid="create-own" onClick={() => setCreate(true)}>
            <span className="choice-copy">
              <strong>建立自己嘅毛孩</strong>
              <span>由空白檔案開始。示範資料唔會混入你嘅記錄。</span>
            </span>
            <span className="choice-go">開始</span>
          </button>
        </>
      ) : (
        <form
          className="card stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim()) {
              setError('請填毛孩名字')
              return
            }
            addPet({
              name,
              species,
              breed,
              birthday,
              sex: sex || undefined,
              conditions: conditions.split(/[、,，]/).map((item) => item.trim()).filter(Boolean),
            })
          }}
        >
          <h2>建立自己嘅毛孩</h2>
          <label>名字<input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：旺財、芝麻" /></label>
          <label>種類
            <select value={species} onChange={(event) => setSpecies(event.target.value as Species)}>
              {SPECIES.map((item) => <option key={item.id} value={item.id}>{item.emoji} {item.label}</option>)}
            </select>
          </label>
          <label>品種<input value={breed} onChange={(event) => setBreed(event.target.value)} placeholder="可留空" /></label>
          <label>生日<input type="date" value={birthday} onChange={(event) => setBirthday(event.target.value)} /></label>
          <label>性別
            <select value={sex} onChange={(event) => setSex(event.target.value as 'female' | 'male' | '')}>
              <option value="">未填</option>
              <option value="female">女</option>
              <option value="male">仔</option>
            </select>
          </label>
          <label>長期病（用頓號分隔）<input value={conditions} onChange={(event) => setConditions(event.target.value)} placeholder="例如：心臟病" /></label>
          {error ? <p className="banner alert">{error}</p> : null}
          <div className="row">
            <button className="btn" type="submit">開始記錄</button>
            <button className="btn secondary" type="button" onClick={() => setCreate(false)}>返回</button>
          </div>
        </form>
      )}
    </main>
  )
}
