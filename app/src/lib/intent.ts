export type QueryAbout = 'expense' | 'breath' | 'weight' | 'poo'
export type PeriodWord = 'today' | 'week' | 'month'

export type Intent =
  | { intent: 'expense'; expense: { amount: number; category: string; note: string } }
  | { intent: 'query'; query: { about: QueryAbout; period: PeriodWord } }
  | { intent: 'question'; question: string }
  | { intent: 'care'; care: string }
  | { intent: 'record'; recordEntries: { type: string; value?: number; note: string }[] }
  | null

const RECORD_RULES: { re: RegExp; type: string }[] = [
  { re: /屙|便便|屎/, type: 'poo' },
  { re: /尿|小便|屙尿/, type: 'pee' },
  { re: /呼吸/, type: 'breath' },
  { re: /磅|體重/, type: 'weight' },
  { re: /食咗|食飯|餵/, type: 'food' },
  { re: /飲水|飲咗/, type: 'water' },
  { re: /藥/, type: 'med' },
  { re: /散步|行咗/, type: 'walk' },
  { re: /沖涼|剪毛|修甲|刷牙|洗耳/, type: 'groom' },
]

const KNOWLEDGE_RE = /幾多種|幾多類|幾多款|幾多樣|有幾多|係咩|咩嚟|什麼|是什麼/
const COUNT_RE = /幾多次|幾多日|平均|總共|統計|幾多錢/
const QUESTION_RE = /點算|點解|正常嗎|有冇事|使唔使|會唔會|怎麼辦|點樣|用咩|緊唔緊要|係咪|咩事|點|幾多|幾耐|係咩|咩嚟|什麼|是什麼|嗎|可唔可以|唔肯|唔食|唔飲|好臭|眼屎|有血|頻密|流血|得唔得|夠唔夠|血便|白色便/

export function expenseCategory(text: string) {
  if (/糧|食|罐頭|零食|飼料/.test(text)) return '糧食'
  if (/醫|藥|診|疫苗|打針|檢查/.test(text)) return '醫療'
  if (/沖涼|剪毛|美容|修甲|洗耳/.test(text)) return '美容'
  if (/玩具|波|公仔/.test(text)) return '玩具'
  if (/保險|保費/.test(text)) return '保險'
  if (/砂|尿片|日用品|頸圈|帶/.test(text)) return '日用品'
  return '其他'
}

function firstNumber(text: string) {
  const match = text.match(/(\d+(?:\.\d+)?)/)
  return match ? Number(match[1]) : undefined
}

function periodOf(text: string): PeriodWord {
  if (/今日|今朝/.test(text)) return 'today'
  if (/星期|週|禮拜/.test(text)) return 'week'
  return 'month'
}

function subjectOf(text: string): QueryAbout | null {
  if (/錢|開支|使費|花費|費用|使咗|花咗|(?<!免)費/.test(text)) return 'expense'
  if (/呼吸/.test(text)) return 'breath'
  if (/體重|磅/.test(text)) return 'weight'
  if (/屙|便便|屎/.test(text)) return 'poo'
  return null
}

/** Diary lookup only when the sentence names a log subject and asks for a count.
 *  「幾多種」 is a knowledge question and must not fall through to poop. */
export function classifyIntent(text: string): Intent {
  const input = text.trim()
  if (!input) return null

  const money = input.match(/(\d+(?:\.\d+)?)\s*(?:蚊|元|块|hkd|\$)/i) ?? input.match(/(?:\$|hkd)\s*(\d+(?:\.\d+)?)/i)
  if (money && !/幾多|平均|總共/.test(input)) {
    return { intent: 'expense', expense: { amount: Number(money[1]), category: expenseCategory(input), note: input } }
  }

  const period = periodOf(input)
  const about = subjectOf(input)
  const knowledge = /幾多種|幾多類|幾多款|幾多樣/.test(input)
  const askingCount = COUNT_RE.test(input) || (/幾多/.test(input) && !!about && !knowledge) || /使咗|花咗/.test(input)
  if (askingCount && about && !knowledge) return { intent: 'query', query: { about, period } }
  if (askingCount && !about) return { intent: 'question', question: input }
  if (/提醒|記住提我/.test(input)) return { intent: 'care', care: input }
  if (/屙唔到尿|尿唔出|屙唔出尿|尿唔到|發燒|口吐白沫|後腳無力/.test(input)) {
    return { intent: 'question', question: input }
  }
  if (knowledge || KNOWLEDGE_RE.test(input) || QUESTION_RE.test(input) || /[？?]|食緊|要注意/.test(input)) {
    return { intent: 'question', question: input }
  }

  const hits = RECORD_RULES.filter((rule) => rule.re.test(input))
  if (hits.length > 0) {
    return {
      intent: 'record',
      recordEntries: hits.map((rule) => ({ type: rule.type, value: firstNumber(input), note: input })),
    }
  }
  return null
}

export function isKnowledgeQuestion(text: string) {
  return KNOWLEDGE_RE.test(text) && !/屙|便便|屎|尿|呼吸|體重|磅|使咗|開支|幾多次/.test(text)
}
