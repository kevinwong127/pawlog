import { focusedFollowUp, followUpTopic, inheritedRecordQuestion, isShortFollowUp, type ChatLine } from './chat'
import { guideForQuestion, openPetAnswer } from './careGuide'
import { periodLabel } from './dates'
import { classifyIntent, type PeriodWord } from './intent'
import { doseGroups, punctuality, slotStateLabel, todaySlots } from './meds'
import { matchedRedFlag } from './safety'
import { expenseSum, recentValues, sumRecords } from './stats'
import { speciesMeta, type PawDB, type Pet } from './types'

export interface LocalReply {
  text: string
  emergency: boolean
  kind: 'emergency' | 'query' | 'knowledge' | 'care' | 'record' | 'expense' | 'chat'
  draft?: {
    type: 'record' | 'expense'
    recordType?: string
    value?: number
    amount?: number
    category?: string
    note: string
  }
  /** Hand-written answer that should win over a remote reply. */
  preferLocal?: boolean
}

/** Record, diary, expense, medication-file, and emergency replies stay on this device. */
export function usesStoredAnswer(reply: LocalReply) {
  return reply.emergency || reply.kind === 'query' || reply.kind === 'record' || reply.kind === 'expense' || reply.kind === 'care'
}

const DISCLAIMER = '以下係參考資訊，唔能夠取代獸醫診斷，我亦唔會幫你確診。'

function medLine(pet: Pet) {
  const groups = doseGroups(pet.meds)
  if (groups.length === 0) return pet.meds.length ? '有藥物但未設時間。' : '記錄入面冇長期藥物。'
  return groups
    .map((group) => `${group.label} ${group.time}：${group.meds.map((med) => `${med.name}${med.dose ? ` ${med.dose}` : ''}`).join('＋')}`)
    .join('；')
}

function breathLine(db: PawDB, pet: Pet, now: Date) {
  const rows = recentValues(db, pet, 'breath', now, 14)
  if (rows.length === 0) return '記錄入面未有呼吸率，我唔會估一個數。'
  const shown = rows.slice(-8)
  const values = shown.map((row) => row.value).filter((value): value is number => typeof value === 'number')
  const min = Math.min(...values)
  const max = Math.max(...values)
  return `近 ${shown.length} 次睡眠呼吸率（記錄實數）：${shown.map((row) => `${row.date.slice(5)} ${row.value}`).join('、')} 下／分鐘（範圍 ${min}–${max}）。`
}

function weightLine(db: PawDB, pet: Pet, now: Date) {
  const rows = recentValues(db, pet, 'weight', now, 120)
  if (rows.length === 0) return '記錄入面未有體重，我唔會估一個數。'
  const latest = rows[rows.length - 1]
  return `最新體重係 ${latest.date} 嘅 ${latest.value} kg（共 ${rows.length} 筆體重記錄）。`
}

function dogHeartKnowledge(pet: Pet) {
  const lines = [
    DISCLAIMER,
    '你問嘅係狗嘅心臟病（包括你講嘅心臘病）大致有幾多種。呢條係一般知識，唔係查日記，所以我唔會報便便、尿尿、體重、呼吸或者開支數字。',
    '常見可以分成五類，方便同獸醫溝通，唔係叫你自己歸類：',
    '1. 慢性瓣膜病（細型老年狗最常見，尤其二尖瓣）',
    '2. 心肌病（大型狗較多見擴張性心肌病）',
    '3. 先天性心臟病（出生結構問題）',
    '4. 心律不整',
    '5. 心包疾病（例如心包積水）',
    '實際係邊一種、嚴不嚴重，要靠聽心、X 光、超聲波同獸醫判斷。',
  ]
  if (pet.conditions.includes('心臟病')) {
    lines.push(`${pet.name} 嘅檔案有心臟病紀錄。想知佢食緊咩藥、呼吸率點，可以直接問，我會只根據佢嘅記錄答。`)
  }
  return lines.join('\n')
}

function catHeartKnowledge(pet: Pet) {
  return [
    DISCLAIMER,
    '你問嘅係貓嘅心臟病大致有幾多種。呢條係一般知識，唔係查日記，所以我唔會報便便、體重或者呼吸次數。',
    '貓較常見嘅方向：',
    '1. 肥厚性心肌病（HCM，貓最常見）',
    '2. 擴張性心肌病',
    '3. 限制性心肌病',
    '4. 先天性心臟病',
    '5. 心律不整，以及由其他病帶嚟嘅繼發性心臟病',
    `${pet.name} 如果檔案寫咗心臟病，具體係邊種都要以獸醫超聲波為準，我唔會喺度幫佢確診。`,
  ].join('\n')
}

function emptyLogHint(pet: Pet, about: 'expense' | 'breath' | 'weight' | 'poo') {
  const kind = speciesMeta(String(pet.species)).label
  if (about === 'poo') {
    return `檔案未有呢段時間嘅便便紀錄。你可以每次喺生活頁記低次數同形狀，之後我就計到 ${pet.name} 嘅規律。一般參考：成日${kind}大約一日一至三次，個別差好遠；軟便、帶血或者成日冇屙就要留意。呢句唔係 ${pet.name} 嘅數字。`
  }
  if (about === 'expense') {
    return `檔案未有呢段時間嘅開支。可以喺記帳記低糧食、醫療同日用品，之後我就計到使咗幾多。而家呢個 0 係未記低，唔係話冇使過錢。`
  }
  if (about === 'breath') {
    return `可以喺 ${pet.name} 瞓得安穩時計 15 秒呼吸次數，乘 4，喺醫療頁記低。我唔會估一個平均數。睡眠時突然快咗好多，或者張口呼吸，就去獸醫。`
  }
  return `可以喺首頁或者醫療記一筆體重，之後先有起點可以比。我唔會估公斤。`
}

function queryText(db: PawDB, pet: Pet, about: 'expense' | 'breath' | 'weight' | 'poo', period: PeriodWord, now: Date) {
  const label = periodLabel(period)
  if (about === 'poo') {
    const { total, days } = sumRecords(db, pet, 'poo', period, now)
    const base = `${pet.name}${label}便便共 ${total} 次（${days} 日有記錄）。呢個數係記錄加總；冇記錄就係 0，我唔會估。`
    return total === 0 ? `${base}\n${emptyLogHint(pet, 'poo')}` : base
  }
  if (about === 'expense') {
    const { total, count } = expenseSum(db, pet, period, now)
    const base = `${pet.name}${label}使咗 HK$ ${total}（${count} 筆）。金額只計記錄入面嘅開支。`
    return count === 0 ? `${base}\n${emptyLogHint(pet, 'expense')}` : base
  }
  if (about === 'breath') {
    const { list } = sumRecords(db, pet, 'breath', period, now)
    const values = list.map((row) => row.value).filter((value): value is number => typeof value === 'number')
    if (values.length === 0) return `${pet.name}${label}未有呼吸率記錄，我唔會估一個平均數。\n${emptyLogHint(pet, 'breath')}`
    const avg = Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
    return `${pet.name}${label}呼吸率共 ${values.length} 次記錄，平均 ${avg} 下／分鐘（實數：${values.join('、')}）。`
  }
  const rows = recentValues(db, pet, 'weight', now, period === 'today' ? 1 : period === 'week' ? 7 : 31).filter((row) =>
    period === 'month' ? row.date.slice(0, 7) === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` : true,
  )
  if (rows.length === 0) return `${pet.name}${label}未有體重記錄，我唔會估。\n${emptyLogHint(pet, 'weight')}`
  const latest = rows[rows.length - 1]
  return `${pet.name}${label}體重最新係 ${latest.value} kg（${latest.date}，共 ${rows.length} 筆）。`
}

function emergencyText(db: PawDB, pet: Pet, flag: string, now: Date) {
  return [
    `🚩 建議即刻去 24 小時獸醫。你提到「${flag}」，呢個係急症警號，唔好淨係喺屋企觀察。`,
    DISCLAIMER,
    `${pet.name} 檔案：${pet.conditions.length ? pet.conditions.join('、') : '冇長期病記錄'}。藥物：${medLine(pet)}`,
    pet.allergies ? `過敏史：${pet.allergies}。去到診所要講。` : '',
    pet.vetPhone ? `如果行得郁，可以先打俾 ${pet.vetName || '獸醫'} ${pet.vetPhone}，同時出發去有急症嘅診所。` : '出發去有急症服務嘅診所。',
    '我唔會判斷係邊種病，亦唔會叫你停處方藥。',
    breathLine(db, pet, now),
  ]
    .filter(Boolean)
    .join('\n')
}

function shortFollowUpText(question: string, pet: Pet, db: PawDB, now: Date, history: ChatLine[]) {
  const q = question.trim()
  const topic = followUpTopic(history)
  const lines = [topic ? `頭先講緊${topic}。而家只答「${q}」。` : `而家只答「${q}」。`]
  if (/藥|食緊/.test(q)) lines.push(`藥物：${medLine(pet)}`)
  if (/呼吸|喘/.test(q)) lines.push(breathLine(db, pet, now))
  if (/體重|磅/.test(q)) lines.push(weightLine(db, pet, now))
  if (/便便|屙|屎/.test(q)) {
    const { total, days } = sumRecords(db, pet, 'poo', 'month', now)
    lines.push(`${pet.name}今個月便便共 ${total} 次（${days} 日有記錄）。呢個數係記錄加總，我唔會估。`)
  }
  const guided = guideForQuestion(q, pet)
  if (guided) lines.push(guided)
  else if (topic === '出街' && /玩具|波|毛巾|衫/.test(q)) {
    lines.push(`${pet.name} 出街可以帶一件熟悉嘅玩具或者毛巾，一次帶一樣就得。細件同會散嘅物件唔好帶，避免吞落肚。`)
  } else if (!/藥|食緊|呼吸|喘|體重|磅|便便|屙|屎/.test(q)) {
    lines.push(openPetAnswer(q, pet))
  }
  if (pet.conditions.length) lines.push(`${pet.name} 檔案有：${pet.conditions.join('、')}。`)
  if (pet.allergies) lines.push(`過敏：${pet.allergies}。`)
  return lines.join('\n')
}

function careText(db: PawDB, pet: Pet, question: string, now: Date) {
  const meta = speciesMeta(String(pet.species))
  const lines = [
    DISCLAIMER,
    `【分析】${pet.name} 係${meta.label}${pet.breed ? `（${pet.breed}）` : ''}。長期病：${pet.conditions.length ? pet.conditions.join('、') : '記錄入面冇'}。`,
    `而家嘅藥物時間：${medLine(pet)}`,
    pet.allergies ? `過敏：${pet.allergies}。任何新藥都要避開，並同獸醫講。` : '',
  ]
  if (/呼吸|喘/.test(question)) lines.push(breathLine(db, pet, now))
  if (/體重|磅/.test(question)) lines.push(weightLine(db, pet, now))
  if (/便便|屎|屙/.test(question)) {
    const { total, days } = sumRecords(db, pet, 'poo', 'month', now)
    lines.push(`${pet.name}今個月便便共 ${total} 次（${days} 日有記錄）。`)
  }
  if (/藥|食緊|注意/.test(question)) {
    const slots = todaySlots(db, pet, now)
    if (slots.length === 0) lines.push('今日未有排定藥物。')
    else lines.push(`今日藥單：${slots.map((slot) => `${slot.label} ${slot.time} ${slotStateLabel(slot)}`).join('；')}。`)
    const score = punctuality(db, pet, now, 14)
    if (score.rate === null) lines.push('近 14 日未有已判定嘅打卡，我唔會估準時率。')
    else lines.push(`近 14 日準時率 ${score.rate}%（${score.punctual} 次準時、${score.late} 次遲、${score.missed} 次錯過，共 ${score.decided} 次）。`)
  }
  if (pet.conditions.includes('心臟病')) {
    lines.push('心臟病毛孩要跟足獸醫嘅薄血藥同利尿藥時間。睡眠呼吸率突然高、夜咳、張口呼吸，都唔好當小事。')
  }
  lines.push('【家居處理】照時間餵藥，唔好自己加減或停藥。食慾、精神、睡眠呼吸率有變就寫低，覆診帶去。')
  lines.push('【🚩紅旗：咩情況要即刻睇獸醫】呼吸困難、張口呼吸、牙齦發白或發紫、突然癱軟、叫唔醒、抽搐、完全唔食唔飲、大量出血。')
  if (!/呼吸|喘|體重|磅|便便|屎|屙|藥|幾多|平均/.test(question)) {
    lines.push(breathLine(db, pet, now))
    lines.push(weightLine(db, pet, now))
  }
  return lines.filter(Boolean).join('\n')
}

export function answerLocal(question: string, pet: Pet, db: PawDB, now = new Date(), history: ChatLine[] = []): LocalReply {
  const flag = matchedRedFlag(question)
  if (flag) return { text: emergencyText(db, pet, flag, now), emergency: true, kind: 'emergency' }

  const inherited = inheritedRecordQuestion(question, history)
  if (inherited) {
    const inheritedIntent = classifyIntent(inherited)
    if (inheritedIntent?.intent === 'query') {
      return { text: queryText(db, pet, inheritedIntent.query.about, inheritedIntent.query.period, now), emergency: false, kind: 'query' }
    }
  }
  const focused = focusedFollowUp(question, history, pet)
  if (focused) return { text: focused, emergency: false, kind: 'knowledge', preferLocal: true }
  if (history.some((turn) => turn.role === 'user') && isShortFollowUp(question)) {
    return { text: shortFollowUpText(question, pet, db, now, history), emergency: false, kind: 'knowledge' }
  }

  const intent = classifyIntent(question)
  const guidedEarly = guideForQuestion(question.trim(), pet)
  const asksFile = /食緊|咩藥|藥物|呼吸率|呼吸點|體重|磅/.test(question) && !/幾多種|幾多類|幾多款/.test(question)
  if (asksFile && intent?.intent !== 'query' && !/\d/.test(question) && !/記低|記一筆|幫我記/.test(question)) {
    return { text: careText(db, pet, question.trim(), now), emergency: false, kind: 'care' }
  }
  if (intent?.intent === 'record' && guidedEarly && !/\d/.test(question) && !/記低|記一筆|幫我記/.test(question)) {
    return { text: guidedEarly, emergency: false, kind: 'knowledge', preferLocal: true }
  }
  if (intent?.intent === 'query') {
    return { text: queryText(db, pet, intent.query.about, intent.query.period, now), emergency: false, kind: 'query' }
  }
  if (intent?.intent === 'expense') {
    return {
      text: `我聽到一筆開支：${intent.expense.category} HK$ ${intent.expense.amount}。撳下面先會寫入 ${pet.name} 嘅帳，我唔會自己估金額。`,
      emergency: false,
      kind: 'expense',
      draft: { type: 'expense', amount: intent.expense.amount, category: intent.expense.category, note: intent.expense.note },
    }
  }
  if (intent?.intent === 'record') {
    const entry = intent.recordEntries[0]
    const valueText = entry.value === undefined ? '（冇寫數，就只記備註）' : `數值 ${entry.value}`
    return {
      text: `我可以幫 ${pet.name} 記一筆${entry.type}，${valueText}。撳確認先寫入，唔會估你冇講嘅次數。`,
      emergency: false,
      kind: 'record',
      draft: { type: 'record', recordType: entry.type, value: entry.value, note: entry.note },
    }
  }
  if (/狗|犬/.test(question) && /心[臟腊臘]/.test(question) && /幾多種|幾多類|幾多款|有幾多|種類/.test(question)) {
    return { text: dogHeartKnowledge(pet), emergency: false, kind: 'knowledge', preferLocal: true }
  }
  if (/貓/.test(question) && /心[臟腊臘]/.test(question) && /幾多種|幾多類|幾多款|有幾多|種類/.test(question)) {
    return { text: catHeartKnowledge(pet), emergency: false, kind: 'knowledge', preferLocal: true }
  }
  const guided = guideForQuestion(question.trim(), pet)
  if (asksFile && !guided) return { text: careText(db, pet, question.trim(), now), emergency: false, kind: 'care' }
  if (guided) return { text: guided, emergency: false, kind: 'knowledge', preferLocal: true }
  if (asksFile) return { text: careText(db, pet, question.trim(), now), emergency: false, kind: 'care' }
  return { text: openPetAnswer(question.trim(), pet), emergency: false, kind: 'knowledge' }
}
