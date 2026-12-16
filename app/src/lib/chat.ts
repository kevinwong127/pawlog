import type { ChatTurn, PawDB, Pet } from './types'

export const CHAT_LIMIT = 30

export interface ChatLine {
  role: 'user' | 'assistant'
  text: string
}

export function chatThread(db: PawDB, petId: string) {
  return (db.chats ?? []).filter((turn) => turn.petId === petId)
}

export function withChatThread(db: PawDB, petId: string, turns: ChatTurn[]): PawDB {
  const others = (db.chats ?? []).filter((turn) => turn.petId !== petId)
  const next = turns.slice(-CHAT_LIMIT).map((turn) => ({ ...turn, petId }))
  return { ...db, chats: [...others, ...next] }
}

export function withoutChatThread(db: PawDB, petId: string): PawDB {
  return { ...db, chats: (db.chats ?? []).filter((turn) => turn.petId !== petId) }
}

function priorUsers(history: ChatLine[]) {
  return history.filter((turn) => turn.role === 'user' && turn.text.trim())
}

function periodPhrase(prior: string | undefined) {
  if (prior && /今日|今朝/.test(prior)) return '今日'
  if (prior && /星期|週|禮拜/.test(prior)) return '今個星期'
  if (prior && /今個月|這個月/.test(prior)) return '今個月'
  return '近幾日'
}

function topicOf(history: ChatLine[]) {
  const blob = priorUsers(history).map((turn) => turn.text).join('\n')
  if (/出街|散步|行街|出門|短途|帶佢出|帶它出|帶牠出/.test(blob)) return '出街'
  if (/飲食|糧|零食|餵/.test(blob)) return '飲食'
  if (/便便|屙|屎/.test(blob)) return '便便'
  if (/呼吸/.test(blob)) return '呼吸'
  if (/體重|磅/.test(blob)) return '體重'
  if (/藥/.test(blob)) return '藥物'
  if (/開支|使咗|花費/.test(blob)) return '開支'
  return ''
}

/** Turn “and breathing?” or “say the count again” into a file query. Ignores numbers from earlier replies. */
export function inheritedRecordQuestion(question: string, history: ChatLine[]) {
  const q = question.trim()
  const prior = [...priorUsers(history)].reverse().find((turn) => /便便|屙|屎|呼吸|體重|磅|開支|使咗/.test(turn.text))
  if (!prior) return null
  if (/今個月|今日|近幾日|星期|週/.test(q) && /便便|呼吸|體重|開支|使咗/.test(q)) return null
  const period = periodPhrase(prior.text)
  if (/呼吸/.test(q) && /^(咁|噉|然後|頭先|剛才)/.test(q)) return `${period}呼吸率幾多`
  if (/體重|磅/.test(q) && /^(咁|噉|然後|頭先|剛才)/.test(q)) return `${period}體重幾多`
  if (/開支|使費|花費/.test(q) && /^(咁|噉|然後|頭先|剛才)/.test(q)) return `${period}使咗幾多`
  if (/再講一次幾多|再問一次幾多|幾多次[？?。]?$/.test(q) && !/呼吸|體重|開支|水|出街/.test(q) && /便便|屙|屎/.test(prior.text)) {
    return `${period}便便幾多次`
  }
  return null
}

function repeatRequested(question: string) {
  return /^(再講一次|重複|再聽一次|頭先再講)[？?。\s]*$/.test(question.trim())
}

function isShortFollowUp(question: string) {
  const q = question.trim()
  if (/出街有什麼|心臟病有幾|食緊咩藥|今個月便便|近幾日呼吸/.test(q)) return false
  return /^(咁|噉|然後|繼續|頭先|剛才|上面|要帶|使唔使|點解|再講|再問|多帶|帶唔帶|要唔要|帶水|要水)/.test(q) || q.length <= 12
}

/**
 * Answer only the new question, using earlier turns for topic.
 * Returns null when this is a fresh question that should use the normal guide.
 */
export function focusedFollowUp(question: string, history: ChatLine[], pet: Pet) {
  const users = priorUsers(history)
  if (users.length === 0) return null
  const q = question.trim()
  if (repeatRequested(q)) {
    const last = [...history].reverse().find((turn) => turn.role === 'assistant' && turn.text.trim())
    return last?.text ?? null
  }
  if (!isShortFollowUp(q)) return null
  const topic = topicOf(history)
  if (/水/.test(q) && /帶|要|使|飲/.test(q)) {
    if (topic === '出街') {
      const heart = pet.conditions.includes('心臟病')
        ? `${pet.name} 檔案有心臟病，水要帶，但唔好行到喘。`
        : ''
      return [
        '要帶。',
        `${pet.name} 就算只係短途出門，都帶水同摺疊碗。`,
        '天氣唔熱，帶少少就夠，途中飲一兩口。熱天或者路面熱，就多帶，唔好等口渴先。',
        '返到屋企再慢慢飲。',
        heart,
        '呢個係出門建議，唔係檔案入面嘅飲水量，我唔會估毫升。',
      ].filter(Boolean).join('\n')
    }
    return `${pet.name} 全日都要有乾淨水。我唔會喺冇紀錄時估毫升。飲得突然多或者突然少，記低再睇。`
  }
  if (topic === '出街' && /便便袋|垃圾袋/.test(q)) return '要帶。短途都帶便便袋，用完打結帶走。'
  if (topic === '出街' && /牽繩|胸背|頸圈/.test(q)) return `要。${pet.name} 用合身胸背帶或者頸圈，牽繩扣實。牌上面寫名字同電話。`
  if (topic === '出街' && /幾耐|幾多分鐘|行幾/.test(q)) return `第一程大約十至十五分鐘就夠。${pet.name} 適應到先慢慢加。熱天改早晚。`
  if (topic === '出街' && /熱|中暑/.test(q)) return `熱就縮短路程，多帶水，避開燙腳嘅路面。${pet.name} 如果喘或者流口水，移到陰涼處並聯絡獸醫。`
  if (topic) {
    return `頭先講緊${topic}。就你而家問嘅「${q}」，我只答呢一問：${pet.name} 一次準備一樣就得。想我再答具體一樣，直接講個名。`
  }
  return null
}
