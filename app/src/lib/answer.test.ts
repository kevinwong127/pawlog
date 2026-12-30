import { describe, expect, it } from 'vitest'
import { answerLocal } from './answer'
import { createDodoDemo, createMimmyDemo } from './demo'
import { buildSystemPrompt } from './gemini'
import { punctuality, slotStateLabel, todaySlots } from './meds'

const now = new Date(2026, 11, 4, 15, 0, 0)

describe('Mimmy demo assistant', () => {
  const db = createMimmyDemo(now)
  const pet = db.pets[0]

  it('answers dog heart-disease kinds without a diary count', () => {
    const reply = answerLocal('狗嘅心臘病有幾多種？', pet, db, now)
    expect(reply.kind).toBe('knowledge')
    expect(reply.text).toContain('瓣膜')
    expect(reply.text).toContain('心肌')
    expect(reply.text).toContain('心律')
    expect(reply.text).not.toMatch(/便便共\s*[1-9]/)
    expect(reply.text).not.toMatch(/共\s*[1-9]\s*次/)
  })

  it('uses the real December poop total', () => {
    const reply = answerLocal('今個月便便幾多次', pet, db, now)
    expect(reply.text).toContain('便便共 3 次')
    expect(reply.text).toContain('4 日有記錄')
  })

  it('says zero instead of inventing a count when the log is empty', () => {
    const empty = { ...db, records: db.records.filter((row) => row.type !== 'poo') }
    const reply = answerLocal('今個月便便幾多次', pet, empty, now)
    expect(reply.text).toContain('便便共 0 次')
    expect(reply.text).toContain('0 日有記錄')
    expect(reply.text).toContain('記低')
    expect(reply.text).not.toContain('未有足夠把握')
  })

  it('sums only the expenses that are actually stored', () => {
    const reply = answerLocal('今個月使咗幾多', pet, db, now)
    expect(reply.text).toContain('HK$ 2419')
    expect(reply.text).toContain('3 筆')
  })

  it('lists recorded breathing rates and does not add a poop count', () => {
    const reply = answerLocal('近幾日呼吸率點？', pet, db, now)
    expect(reply.text).toContain('34')
    expect(reply.text).toContain('42')
    expect(reply.text).not.toMatch(/便便共/)
  })

  it('leads emergencies to a vet and does not diagnose', () => {
    const reply = answerLocal('佢而家張口呼吸，叫唔醒', pet, db, now)
    expect(reply.emergency).toBe(true)
    expect(reply.text).toContain('建議即刻去 24 小時獸醫')
    expect(reply.text).toContain('唔能夠取代獸醫')
    expect(reply.text).not.toContain('確診為')
    expect(reply.text).not.toMatch(/便便共/)
  })

  it('grounds medication questions in the schedule', () => {
    const reply = answerLocal('Mimmy 食緊咩藥？要注意咩？', pet, db, now)
    expect(reply.text).toContain('Clopidogrel')
    expect(reply.text).toContain('¼ 粒')
    expect(reply.text).toContain('Furosemide')
    expect(reply.text).toContain('08:00')
    expect(reply.text).toContain('20:00')
    expect(reply.text).toContain('青霉素')
  })
})

describe('pet care questions', () => {
  const db = createDodoDemo(now)
  const pet = db.pets[0]

  it('gives outing advice even when the question is not in the log', () => {
    const reply = answerLocal('我想帶它出街有什麼介紹', pet, db, now)
    expect(reply.kind).toBe('knowledge')
    expect(reply.preferLocal).toBe(true)
    expect(reply.text).toContain('便便袋')
    expect(reply.text).toContain('水')
    expect(reply.text).toContain(pet.name)
    expect(reply.text).not.toContain('未有足夠把握')
    expect(reply.text).not.toMatch(/便便共\s*[1-9]/)
  })

  it('answers diet and a named food without refusing', () => {
    const diet = answerLocal('日常飲食點安排', pet, db, now)
    expect(diet.text).toContain('寵物糧')
    expect(diet.text).not.toContain('未有足夠把握')
    const grape = answerLocal('豆豆食得提子嗎', pet, db, now)
    expect(grape.text).toContain('唔好食')
    expect(grape.text).toContain('獸醫')
  })

  it('answers whether to bring water without repeating the outing script', () => {
    const first = answerLocal('我想帶豆豆出街，可以當一次短途出門', pet, db, now)
    expect(first.text).toContain('便便袋')
    const follow = answerLocal('要帶水嗎', pet, db, now, [
      { role: 'user', text: '我想帶豆豆出街，可以當一次短途出門' },
      { role: 'assistant', text: '便便共 99 次。' + first.text },
    ])
    expect(follow.text.startsWith('要帶')).toBe(true)
    expect(follow.text).toContain('水')
    expect(follow.text).toContain('摺疊碗')
    expect(follow.text).not.toContain('便便袋')
    expect(follow.text).not.toContain('你可以咁介紹')
    expect(follow.text).not.toContain('接住頭先')
    expect(follow.text).not.toContain('99')
    expect(follow.text.length).toBeLessThan(first.text.length)
  })

  it('answers a short follow-up from the earlier topic and the pet record', () => {
    const history = [
      { role: 'user' as const, text: '我想帶豆豆出街，可以當一次短途出門' },
      { role: 'assistant' as const, text: '要帶水。' },
    ]
    const reply = answerLocal('要帶玩具嗎', pet, db, now, history)
    expect(reply.text).toContain('玩具')
    expect(reply.text).toContain(pet.name)
    expect(reply.text).toContain('頭先講緊出街')
    expect(reply.text).not.toContain('直接講個名')
    const breath = answerLocal('呼吸點', pet, db, now, history)
    expect(breath.text).toContain('呼吸率')
    expect(breath.text).not.toContain('直接講個名')
  })

  it('a count follow-up uses the file and does not copy a number from the previous reply', () => {
    const history = [
      { role: 'user' as const, text: '今個月便便幾多次' },
      { role: 'assistant' as const, text: '便便共 99 次' },
    ]
    const reply = answerLocal('再講一次幾多次', pet, db, now, history)
    expect(reply.kind).toBe('query')
    expect(reply.text).toContain('便便共 0 次')
    expect(reply.text).not.toContain('99')
    expect(reply.text).not.toContain('便便袋')
  })

  it('answers a hospital question about what was asked', () => {
    const reply = answerLocal('灣仔有寵物醫院嗎？', pet, db, now)
    expect(reply.kind).toBe('knowledge')
    expect(reply.text.startsWith('有。')).toBe(true)
    expect(reply.text).toContain('灣仔動物醫院')
    expect(reply.text).toContain('皇后大道東獸醫診所')
    expect(reply.text).toContain('The Pet Vet')
    expect(reply.text).toContain('香港愛護動物協會')
    expect(reply.text).toContain('交加里7號')
    expect(reply.text).not.toContain('呢條我可以從日常照顧講')
    expect(reply.text).not.toContain('我唔會估')
    expect(reply.text).not.toContain('檔案未有')
    expect(reply.text).not.toContain('呼吸困難')
    expect(reply.text).not.toContain('唔能夠取代獸醫')
    expect(reply.text).not.toContain('地圖')
    expect(reply.text).not.toContain('Gemini')
    expect(reply.text).not.toContain('Firebase')
  })

  it('answers an unmatched pet question about what was asked', () => {
    const reply = answerLocal('新屋企點樣幫佢適應', pet, db, now)
    expect(reply.text).toContain('新屋企')
    expect(reply.text).toContain(pet.name)
    expect(reply.text).not.toContain('呢條我可以從日常照顧講')
    expect(reply.text).not.toContain('而家答唔到')
    expect(reply.text).not.toContain('未有足夠把握')
    expect(reply.text).not.toContain('Gemini')
  })

  it('answers why a dog circles, without daily care or a missing-answer line', () => {
    const reply = answerLocal('狗點解會轉圈', pet, db, now)
    expect(reply.text).toContain('轉圈')
    expect(reply.text).toContain('追自己條尾')
    expect(reply.text).not.toContain('未有可以核實')
    expect(reply.text).not.toContain('固定作息')
    expect(reply.text).not.toContain('呢條我可以從日常照顧講')
  })

  it('answers kneading and Hong Kong transport questions directly', () => {
    const knead = answerLocal('貓點解會踩奶', pet, db, now)
    expect(knead.text).toContain('踩奶')
    expect(knead.text).not.toContain('未有可以核實')
    const mtr = answerLocal('港鐵可唔可以帶狗', pet, db, now)
    expect(mtr.text).toContain('港鐵')
    expect(mtr.text).toContain('導盲犬')
    expect(mtr.text).toContain('輕鐵')
    expect(mtr.text).not.toContain('未有可以核實')
  })

  it('answers the audited symptom questions about the symptom that was asked', () => {
    expect(answerLocal('狗夜晚咳', pet, db, now).text).toContain('咳')
    expect(answerLocal('狗夜晚咳', pet, db, now).text).not.toContain('夜晚唔瞓')
    expect(answerLocal('貓夜晚咳', pet, db, now).text).toContain('咳')
    expect(answerLocal('貓夜晚咳', pet, db, now).text).not.toContain('晨昏活動')
    expect(answerLocal('幼犬肚瀉', pet, db, now).text).toContain('肚瀉')
    expect(answerLocal('幼犬肚瀉', pet, db, now).text).not.toContain('少量多餐')
    expect(answerLocal('幼犬軟便', pet, db, now).text).toContain('軟便')
    expect(answerLocal('幼犬嘔', pet, db, now).text).toContain('嘔')
    expect(answerLocal('幼犬嘔', pet, db, now).text).not.toContain('少量多餐')
    expect(answerLocal('幼貓肚瀉', pet, db, now).text).toContain('肚瀉')
    expect(answerLocal('幼貓肚瀉', pet, db, now).text).not.toContain('保暖')
    expect(answerLocal('貓舔毛球', pet, db, now).text).toContain('毛球')
    expect(answerLocal('貓舔毛球', pet, db, now).text).not.toContain('舔人或者舔地')
  })

  it('treats inability to urinate as urgent and does not offer a poo record', () => {
    for (const question of ['狗屙唔到尿', '貓屙唔到尿']) {
      const reply = answerLocal(question, pet, db, now)
      expect(reply.emergency, question).toBe(true)
      expect(reply.text, question).toContain('建議即刻去 24 小時獸醫')
      expect(reply.text, question).not.toContain('記一筆')
    }
  })

  it('gives a direct answer for questions that previously had no verified reply', () => {
    const questions = ['狗發燒', '貓發燒', '狗口吐白沫', '貓後腳無力', '狗可唔可以飲酒', '狗可唔可以食生蛋', '狗可唔可以食魚']
    for (const question of questions) {
      const reply = answerLocal(question, pet, db, now)
      expect(reply.text, question).not.toContain('未有可以核實')
      expect(reply.text.length, question).toBeGreaterThan(12)
    }
    expect(answerLocal('狗發燒', pet, db, now).text).toContain('發燒')
    expect(answerLocal('狗口吐白沫', pet, db, now).text).toContain('白沫')
    expect(answerLocal('貓後腳無力', pet, db, now).text).toContain('後腳')
    expect(answerLocal('狗可唔可以飲酒', pet, db, now).text).toContain('酒精')
    expect(answerLocal('狗可唔可以食生蛋', pet, db, now).text).toContain('生雞')
    expect(answerLocal('狗可唔可以食魚', pet, db, now).text).toContain('魚')
  })

  it('marks lily, aloe and pothos from the ASPCA dog and cat lists', () => {
    expect(answerLocal('狗可唔可以食蘆薈', pet, db, now).text).toContain('唔好食')
    expect(answerLocal('狗可唔可以咬黃金葛', pet, db, now).text).toContain('唔好食')
    expect(answerLocal('狗可唔可以食百合', pet, db, now).text).toContain('對狗唔係有毒')
    expect(answerLocal('貓可唔可以食百合', pet, db, now).text).toContain('腎衰竭')
    expect(answerLocal('貓可唔可以食雞骨', pet, db, now).text).toContain('唔好食')
  })

  it('does not replace an unmatched ordinary question with daily care', () => {
    const reply = answerLocal('狗點解會轉圈', pet, db, now)
    expect(reply.text).not.toContain('固定作息')
    expect(reply.text).not.toContain('出門用牽繩')
    expect(reply.text).not.toContain('呢條我可以從日常照顧講')
    expect(reply.text).not.toContain('精神、食慾、飲水、便便同活動')
  })

  it('does not turn a medicine question that mentions a vet into a clinic list', () => {
    const reply = answerLocal('獸醫叫我點餵藥', pet, db, now)
    expect(reply.text).not.toContain('灣仔動物醫院')
    expect(reply.text).not.toContain('有。灣仔有寵物醫院')
  })

  it('answers a wide set of ordinary pet questions directly', () => {
    const questions = [
      '狗點解會轉圈',
      '貓點解會踩奶',
      '狗成日舔地板',
      '貓半夜周圍跑',
      '狗突然周圍衝',
      '貓匿埋唔出嚟',
      '狗一見人就吠',
      '貓哈氣係咩意思',
      '狗搖尾係咪開心',
      '幼犬一日食幾多餐',
      '幼貓可唔可以飲牛奶',
      '老狗行得慢',
      '貓唔用貓砂盆',
      '狗有跳蚤點算',
      '貓要打咩疫苗',
      '狗幾時絕育',
      '貓懷孕有咩徵狀',
      '狗口臭',
      '貓刷牙',
      '狗沖涼幾耐一次',
      '貓唔肯飲水',
      '狗便秘',
      '貓嘔毛球',
      '狗耳仔好臭',
      '貓眼屎多',
      '狗咳',
      '貓跛',
      '狗驚打雷',
      '兩隻貓打交',
      '狗寄養要準備咩',
      '貓走失點算',
      '港鐵可唔可以帶狗',
      '香港狗要唔要領牌',
      '銅鑼灣有冇獸醫',
      '狗可唔可以食芝士',
      '貓可唔可以食提子',
      '狗一日飲幾多水',
      '貓瞓幾耐先正常',
      '狗點樣教坐下',
      '貓抓梳化',
      '狗食草',
      '貓追尾巴',
      '狗怕剪指甲',
      '貓唔俾人抱',
      '狗坐車嘔',
      '夏天點樣照顧狗',
      '貓可唔可以出街',
      '狗牌唔見咗',
      '幼犬幾時可以出街',
      '貓呼嚕係咩意思',
    ]
    for (const question of questions) {
      const reply = answerLocal(question, pet, db, now)
      expect(reply.text, question).not.toContain('未有可以核實')
      expect(reply.text, question).not.toContain('呢條我可以從日常照顧講')
      expect(reply.text, question).not.toContain('固定作息：食、行、玩、瞓')
      expect(reply.text, question).not.toContain('呢件事要按身體')
      expect(reply.text, question).not.toContain('記一筆')
      expect(reply.text.length, question).toBeGreaterThan(12)
    }
    expect(answerLocal('狗驚打雷', pet, db, now).text).toContain('打雷')
    expect(answerLocal('貓抓梳化', pet, db, now).text).toContain('抓板')
    expect(answerLocal('貓嘔毛球', pet, db, now).text).toContain('毛球')
    expect(answerLocal('狗可唔可以食芒果', pet, db, now).text).toContain('芒果')
    expect(answerLocal('幼犬一日食幾多餐', pet, db, now).text).toContain('四餐')
    expect(answerLocal('貓砂幾耐換一次', pet, db, now).text).toContain('貓砂')
    expect(answerLocal('貓可唔可以食蒜', pet, db, now).text).toContain('蒜')
    expect(answerLocal('沙田有冇獸醫', pet, db, now).text).toContain('沙田')
    expect(answerLocal('沙田有冇獸醫', pet, db, now).text).not.toContain('灣仔動物醫院')
    const weight = answerLocal('豆豆體重', pet, db, now)
    expect(weight.text).toContain('體重')
    expect(weight.text).not.toContain('記一筆')
  })

  it('answers paraphrased ordinary questions without the generic fallback', () => {
    const questions = [
      '貓匿喺床底唔出',
      '狗一聽到門鐘就狂叫',
      '貓點解鍾意坐喺鍵盤',
      '狗食得太快點算',
      '貓下巴有黑點',
      '狗休息都喘',
      '貓幾耐剪一次甲',
      '狗可唔可以食麵包',
      '貓可唔可以咬黃金葛',
      '狗可唔可以食榴槤',
      '貓自己留一日得唔得',
      '狗鼻哥成日乾',
    ]
    for (const question of questions) {
      const reply = answerLocal(question, pet, db, now)
      expect(reply.text, question).not.toContain('呢件事要按身體')
      expect(reply.text, question).not.toContain('未有可以核實')
      expect(reply.text.length, question).toBeGreaterThan(12)
    }
    expect(answerLocal('貓點解鍾意坐喺鍵盤', pet, db, now).text).toContain('鍵盤')
    expect(answerLocal('狗食得太快點算', pet, db, now).text).toContain('慢食')
    expect(answerLocal('貓下巴有黑點', pet, db, now).text).toContain('下巴')
  })

  it('answers a homing question without the daily-care paragraph', () => {
    const reply = answerLocal('貓會唔會認路返屋企', pet, db, now)
    expect(reply.text).toContain('認')
    expect(reply.text).toContain(pet.name)
    expect(reply.text).not.toContain('呢條我可以從日常照顧講')
    expect(reply.text).not.toContain('而家答唔到')
    expect(reply.text).not.toContain('你可以再講想知邊一部分')
  })
})

describe('medication states', () => {
  const db = createMimmyDemo(now)
  const pet = db.pets[0]

  it('shows missed, taken and late from the sample clock', () => {
    const today = todaySlots(db, pet, now).map(slotStateLabel)
    expect(today).toContain('錯過')
    expect(today).toContain('未到')
    const score = punctuality(db, pet, now, 14)
    expect(score.punctual).toBeGreaterThan(0)
    expect(score.late).toBeGreaterThan(0)
    expect(score.missed).toBeGreaterThan(0)
    expect(score.rate).not.toBeNull()
  })
})

describe('gemini prompt', () => {
  const db = createMimmyDemo(now)
  const pet = db.pets[0]

  it('wraps a real key call in the same safety rules and hides diary counts for knowledge questions', () => {
    const prompt = buildSystemPrompt(pet, db, '狗嘅心臘病有幾多種？', now)
    expect(prompt).toContain('唔可以確診')
    expect(prompt).toContain('禁止編造')
    expect(prompt).toContain('日常照顧')
    expect(prompt).toContain('具體有用')
    expect(prompt).toContain('第一句直接答')
    expect(prompt).toContain('灣仔動物醫院')
    expect(prompt).toContain('唔好估主人想做咩')
    expect(prompt).toContain('最新一問')
    expect(prompt).toContain('唔好照抄')
    expect(prompt).toContain('Clopidogrel')
    expect(prompt).not.toMatch(/便便共/)
    expect(prompt).not.toMatch(/AIza/)
  })

  it('includes real log numbers only for record questions', () => {
    const prompt = buildSystemPrompt(pet, db, '今個月便便幾多次', now)
    expect(prompt).toContain('便便共 3 次')
  })
})
