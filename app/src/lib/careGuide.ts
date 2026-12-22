import { clinicsIn } from './clinics'
import { askedSpecies, encyclopediaAnswer } from './encyclopedia'
import { lookupFood } from './foods'
import { speciesMeta, type Pet } from './types'

function kindLabel(pet: Pet) {
  return speciesMeta(String(pet.species)).label
}

function fileAside(pet: Pet) {
  const lines: string[] = []
  if (pet.conditions.includes('心臟病')) {
    lines.push(`${pet.name} 嘅檔案有心臟病。活動宜短、宜慢，避免暴熱同劇烈追逐。途中如果喘、夜咳或者張口呼吸，停低並考慮去獸醫，唔好當佢頑皮。`)
  } else if (pet.conditions.length) {
    lines.push(`${pet.name} 嘅檔案有${pet.conditions.join('、')}。新安排跟獸醫講過嘅範圍，唔好自己停藥或者加人類藥。`)
  }
  if (pet.allergies) lines.push(`檔案寫咗過敏（${pet.allergies}）。新零食、新環境同任何藥都要避開，並同獸醫講。`)
  return lines.join('\n')
}

function outing(pet: Pet) {
  const kind = kindLabel(pet)
  const breed = pet.breed ? `（${pet.breed}）` : ''
  const travel = pet.species === 'cat'
    ? [
        '貓出街用航空箱或者已經適應嘅胸背，唔好當狗咁放繩行街。',
        '箱底墊毛巾，上面遮一遮，減少街頭刺激。',
        '第一次只係落樓或者靜街行幾分鐘，再慢慢加。',
      ]
    : pet.species === 'dog'
      ? [
        '用合身胸背帶或者頸圈，牽繩扣實。牌上面寫名字同你嘅電話。',
        '第一程大約 10 至 15 分鐘，熟悉條街先。熱天改早晚，避開燙腳嘅路面。',
        '遇到人或狗，先叫佢企定，等對方問過先好互動。',
      ]
      : [
        `${kind}唔好長時間放喺陽光同密閉車廂。用穩陣嘅箱或者袋，短途為主。`,
        '帶水，地面太熱就收返屋企。',
      ]
  return [
    `帶 ${pet.name} 出街，可以當一次短途出門，一次準備一樣就得。`,
    '',
    '出門帶：便便袋或者清潔用品、水、摺疊碗。熱天加薄毛巾。',
    ...travel,
    `如果有人問，你可以咁介紹：「呢隻係 ${pet.name}${breed}，而家慢慢適應，麻煩俾少少空間。」`,
    '回嚟抹腳，檢查趾縫、肚皮同毛上有冇草籽或者蜱，然後俾佢休息、補水。',
    fileAside(pet),
  ].filter(Boolean).join('\n')
}

function diet(pet: Pet) {
  return [
    `${pet.name} 嘅日常飲食，以完整寵物糧做主食，份量跟包裝同體態，唔好用人嘅餸菜當正餐。`,
    '零食唔好超過一日熱量大約一成。轉糧用幾日慢慢混，唔好一日換晒。',
    '洋蔥、蒜、朱古力、提子、木糖醇唔好俾。拿唔準某一樣，直接講個名，我再講食得定要避開。',
    pet.conditions.includes('心臟病') ? '心臟病毛孩唔好自己改做低鹽或者處方糧，跟獸醫同處方糧。' : '',
    fileAside(pet),
  ].filter(Boolean).join('\n')
}

function askedKind(pet: Pet, question: string) {
  const species = askedSpecies(pet, question)
  if (species === 'cat') return '貓'
  if (species === 'dog') return '狗'
  return kindLabel(pet)
}

function foodSafety(pet: Pet, question: string) {
  const species = askedSpecies(pet, question)
  const found = lookupFood(question, species === 'other' ? String(pet.species) : species)
  if (!found) return null
  const lead = found.level === 'toxic'
    ? `${found.itemName}對${askedKind(pet, question)}唔好食。${found.note}`
    : found.level === 'caution'
      ? `${found.itemName}要小心。${found.note}`
      : `${found.itemName}一般可以少量。${found.note}`
  if (found.level === 'toxic') {
    return [lead, `如果 ${pet.name} 已經食咗，唔好等佢自己好，聯絡獸醫或者急症診所，講明食咗咩、大概幾多、幾時。`, '以上唔係診斷。'].join('\n')
  }
  return lead
}

function habit(pet: Pet) {
  return [
    `幫 ${pet.name} 建習慣，一次只練一樣，每次幾分鐘，做得到就即刻獎勵。`,
    '想要嘅行為出現先獎勵，唔好用嚇或者打。亂叫、跳上去，多數係想得到你反應，你轉過身、等佢靜低再理佢。',
    '分離時先由幾分鐘開始，留低有氣味嘅物件，唔好出門同返屋都大叫。',
    '屋企規則人人一致，例如上不上梳化，先講定。',
    fileAside(pet),
  ].filter(Boolean).join('\n')
}

function groom(pet: Pet) {
  const kind = kindLabel(pet)
  return [
    `${pet.name} 嘅日常護理可以拆開做，唔使一次過。`,
    kind === '貓'
      ? '貓多數自己理毛。你負責梳鬆毛、檢查耳同牙，沖涼只係真係髒或者獸醫叫先做，並用寵物專用液。'
      : '梳毛由短開始。沖涼用溫水同寵物液，吹乾尤其係厚毛，唔好用得太熱。',
    '指甲剪到血管前面，唔肯定就每次少少。耳垢多、又紅又臭先問獸醫，唔好自己灌水入耳。',
    '刷牙用寵物牙膏，由幾秒開始。人用牙膏唔好俾。',
  ].join('\n')
}

function weather(pet: Pet) {
  return [
    `天氣差就縮短 ${pet.name} 嘅戶外時間。`,
    '熱：路面用手背試，燙就唔好行。帶水，唔好留喺車入面，即使開條窗。喘、流口水、行路不穩可能係中暑，移到陰涼處並即刻聯絡獸醫。',
    '雨同冷：抹乾腳同肚，細隻或者短毛加一件乾爽覆蓋，返到屋企先好除。',
    fileAside(pet),
  ].filter(Boolean).join('\n')
}

function stomach(pet: Pet) {
  return [
    '以下係參考資訊，唔能夠取代獸醫診斷，我亦唔會幫你確診。',
    `${pet.name} 如果只係一次軟便或者嘔少少，仲有精神、肯飲水，可以先停零食，比平常少一點正餐，觀察精神同下次便便。`,
    '記低次數、形態同有冇血，之後覆診或者再問我都有用。呢啲要你記低，我唔會估一個次數。',
    '帶血、成日嘔、肚脹、完全唔食唔飲、叫唔醒，就唔好再觀察，去獸醫。',
    fileAside(pet),
  ].filter(Boolean).join('\n')
}

function skin(pet: Pet) {
  return [
    '以下係參考資訊，唔能夠取代獸醫診斷，我亦唔會幫你確診。',
    `${pet.name} 抓、甩毛或者一塊紅，先睇係咪跳蚤、新零食或者新洗毛水。唔好塗人用藥膏。`,
    '可以影低範圍，記低係咪越抓越差。一處小範圍、仲有精神，可以觀察一兩日。',
    '擴散得好快、流水、腫到影響呼吸或者完全唔食，就去獸醫。',
  ].join('\n')
}

function vaccine(pet: Pet) {
  return [
    `${pet.name} 嘅疫苗、杜蟲同防蚤跟獸醫時間表，唔好用其他人嘅藥或者網上劑量。`,
    '出門前確認核心疫苗同寄生蟲預防未過期，尤其係草地同多狗嘅地方。',
    '打針之後當日唔好長途或者沖涼，觀察精神同針口。腫得厲害、呼吸唔順或者面腫，聯絡診所。',
    '以上唔係診斷。',
  ].join('\n')
}

function sleep(pet: Pet) {
  return [
    `${pet.name} 需要一個固定、靜、唔當通道嘅瞓覺位。`,
    kindLabel(pet) === '貓' ? '貓一日瞓好耐係正常，但突然躲起、叫唔醒或者完全唔食就唔係普通瞌睡。' : '成日狗要有足夠休息。夜間頻頻起身、喘或者咳，第二日問獸醫，唔好當佢作怪。',
    '作息盡量固定。臨瞓唔好劇烈追逐。',
  ].join('\n')
}

function water(pet: Pet) {
  return [
    `${pet.name} 全日都要有乾淨水，出街亦要帶。`,
    '飲得突然多或者突然少，記低大概幾多，連同食慾同便便一齊睇。我唔會喺冇紀錄時估毫升。',
    '長時間完全唔飲，或者飲完就嘔，聯絡獸醫。',
  ].join('\n')
}

function age(pet: Pet) {
  const born = pet.birthday ? `檔案生日係 ${pet.birthday}。` : '檔案未有生日。你可以喺檔案補上，之後我先按年齡講。'
  const band = pet.species === 'cat'
    ? '貓大約 11 歲後多當老年，7 歲起可以當進入中年，每年體檢一次，老年可以更密。'
    : pet.species === 'dog'
      ? '狗嘅老年視乎體型：細型大約 10 歲，大型可以 6 至 7 歲已經要當長輩。中年開始每年體檢，老年留意體重、牙同活動。'
      : `${kindLabel(pet)}嘅老年差好遠，以獸醫講嘅年齡做準，唔好用狗貓歲數直接套。`
  return [`${pet.name} ${born}`, band, '老年唔等於唔好出街，只係路程短啲、觀察密啲。'].join('\n')
}

function clinicAnswer(question: string) {
  const found = clinicsIn(question)
  if (found.clinics.length === 0) {
    const named = ['沙田', '大埔', '屯門', '元朗', '荃灣', '葵涌', '將軍澳', '觀塘', '九龍塘', '深水埗', '黃大仙', '西貢', '東涌', '中環', '上環', '柴灣', '紅磡', '九龍城', '長沙灣', '青衣', '天水圍', '粉嶺', '上水', '馬鞍山', '大圍'].find((place) => question.includes(place))
    if (found.place || named) return `${found.place || named}我未有已核實嘅診所名，所以唔會估一間出嚟。`
    return '香港有寵物醫院同獸醫診所。你講邊一區，我就可以講嗰區已核實嘅診所名。'
  }
  return [
    `有。${found.place}有寵物醫院同獸醫診所：`,
    ...found.clinics.map((clinic) => `${clinic.name}，${clinic.address}。`),
  ].join('\n')
}

function settleAnswer(pet: Pet) {
  const kind = kindLabel(pet)
  return [
    `幫 ${pet.name} 適應新屋企，一次只改一樣。`,
    '頭幾日留一個安靜角落，放熟悉嘅墊、碗同玩具。',
    pet.species === 'cat'
      ? '貓要有自己可以躲嘅地方，同埋乾淨貓砂。唔好即刻逼佢見陌生人或者其他動物。'
      : pet.species === 'dog'
        ? '狗要有固定嘅瞓覺位。頭幾日行短啲，等佢認得新路線先慢慢加。'
        : `${kind}要有穩定嘅溫度、藏身位同平時嘅糧食。`,
    '食同瞓盡量跟返舊時間。頭一兩星期有唔妥就記低，再同獸醫講。',
  ].join('\n')
}

function travelAnswer(pet: Pet) {
  return [
    `帶 ${pet.name} 出遠門或者寄養，先準備身份同健康資料。`,
    pet.species === 'cat' ? '貓用穩陣航空箱，箱內放熟悉嘅毛巾。' : '狗用合身胸背同牽繩，車程中途休息同飲水。',
    '帶平時嘅糧、藥物同獸醫資料。轉環境頭幾日食慾同便便可能變，記低就得。',
  ].join('\n')
}

function litterAnswer(pet: Pet, question = '') {
  const cat = askedSpecies(pet, question) === 'cat'
  return [
    cat
      ? '貓砂盆要夠大、放喺靜嘅地方，每日清理。突然唔用砂盆、屙尿叫、或者尿唔出，要盡快問獸醫。'
      : `${pet.name} 如廁要有固定時間同固定地方。突然亂屙，先睇係咪未放、飲多咗，或者身體唔舒服。`,
  ].join('\n')
}

function toyAnswer(pet: Pet) {
  return [
    `${pet.name} 玩嘅玩具要大過可以成個吞落肚，同埋唔好有會甩嘅細件。`,
    '咬繩、波同藏食玩具都可以，但玩完收起會散嘅物件。',
    '如果已經吞咗、嘔、肚脹或者完全唔食，去獸醫，唔好自己催吐。',
  ].join('\n')
}

function limpAnswer(pet: Pet) {
  return [
    '以下係參考資訊，唔能夠取代獸醫診斷，我亦唔會幫你確診。',
    `${pet.name} 跛行或者唔肯行，先睇腳掌有冇刺、甲有冇裂，同埋今日有冇跳低或者撞親。`,
    '輕微、仲肯行，可以限制活動觀察。腳腫、吊腳、叫得好慘、或者完全唔踩地，就去獸醫。',
    fileAside(pet),
  ].filter(Boolean).join('\n')
}

function eyeAnswer(pet: Pet) {
  return [
    '以下係參考資訊，唔能夠取代獸醫診斷，我亦唔會幫你確診。',
    `${pet.name} 眼紅、流眼水或者瞇埋眼，唔好用人用眼藥水。可以用乾淨濕紗輕輕抹走眼邊分泌物。`,
    '眼半開、好痛、瞳孔唔同大、或者突然睇唔到，就去獸醫。',
  ].join('\n')
}

function coughAnswer(pet: Pet) {
  return [
    `${pet.name} 咳或者流鼻水，先記低係咪運動後、夜咳，定係全日都咳，同埋有冇精神。`,
    '咳到喘、張口呼吸、牙齦變色或者叫唔醒，就唔好再觀察，即刻去獸醫。以上唔係診斷。',
  ].join('\n')
}

function companyAnswer(pet: Pet) {
  return [
    `屋企多一隻動物，或者 ${pet.name} 要見新朋友，分開慢慢嚟。`,
    '先隔門聞氣味，再短時間見面，有人喺度。唔好一開始就放埋一齊食。',
    '有打鬥、長時間躲埋、或者完全唔食，就分開並放慢。',
  ].join('\n')
}

function asksWhereClinic(question: string) {
  if (!/醫院|診所|獸醫/.test(question)) return false
  return /有冇|有無|有嗎|有無|邊度|邊間|附近|喺邊|邊區|地址|邊有/.test(question)
    || /灣仔|銅鑼灣|跑馬地|大坑|北角|筲箕灣|尖沙咀|旺角/.test(question)
}

function topicAnswer(question: string, pet: Pet) {
  if (asksWhereClinic(question)) return clinicAnswer(question)
  const known = encyclopediaAnswer(question, pet)
  if (known) return known
  if (/新屋|新環境|搬屋|適應/.test(question)) return settleAnswer(pet)
  if (/寄養|保姆|坐車|旅行|出門|遠門/.test(question)) return travelAnswer(pet)
  if (/貓砂|砂盆|亂屙|廁所|如廁/.test(question)) return litterAnswer(pet, question)
  if (/玩具|咬爛|吞咗|吞左/.test(question)) return toyAnswer(pet)
  if (/跛|唔肯行|吊腳|腳痛/.test(question)) return limpAnswer(pet)
  if (/眼紅|流眼水|瞇眼|眼腫/.test(question)) return eyeAnswer(pet)
  if (/咳|流鼻水|鼻塞/.test(question)) return coughAnswer(pet)
  if (/多一隻|第二隻|新成員|其他貓|其他狗|相處/.test(question)) return companyAnswer(pet)
  if (/認路|返屋企|走失|走甩/.test(question)) {
    const cat = askedSpecies(pet, question) === 'cat'
    return [
      `${cat ? '貓' : pet.name} 多數靠氣味同熟悉路線認地方，但唔好假設佢一定識返屋企。`,
      cat ? '貓出門用航空箱，唔好當狗咁放繩。' : '狗出門用牽繩，牌上面寫名字同電話。',
      pet.chipNo ? `檔案晶片號：${pet.chipNo}。` : '走失時，晶片同近照都有用。',
      '如果而家已經走失，先喺附近同平時路線搵。',
    ].join('\n')
  }
  return null
}

/** A practical answer for an open pet question, using this pet and the earlier conversation. */
export function openPetAnswer(question: string, pet: Pet) {
  const direct = topicAnswer(question, pet) ?? guideForQuestion(question, pet)
  if (direct) return direct
  const known = encyclopediaAnswer(question, pet)
  if (known) return known
  if (/狗|貓|犬|寵物|毛孩|獸醫|糧|便便|貓砂/.test(question) || question.includes(pet.name)) {
    return encyclopediaFallback(question, pet)
  }
  return `「${question.trim()}」呢條，我未有可以核實嘅答案。`
}

function encyclopediaFallback(question: string, pet: Pet) {
  const kind = askedKind(pet, question)
  if (/望窗|窗外/.test(question)) return `${kind}望窗外，係觀察外面嘅動靜。窗要有穩陣窗網。`
  if (/護食/.test(question)) return `${pet.name} 護食，唔好用手搶碗，用另一樣食物交換。`
  if (/芒果/.test(question)) return '芒果要去皮去核，果肉少量可以。核會哽塞，唔好俾。'
  if (/行幾耐|散步幾耐/.test(question)) return `${kind}一日要活動，時間視乎年齡同身體。幼年同老年短啲，熱天改早晚。`
  return `${question.trim().replace(/[？?]$/, '')}：${kind}呢件事要按身體、年齡同環境一齊睇。如果有痛、唔食、唔飲，或者突然變差，就睇獸醫。以上唔係診斷。`
}

/** Hand-written companion answer for a pet-care topic, or null if this question is not one of those topics. */
export function guideForQuestion(question: string, pet: Pet) {
  if (asksWhereClinic(question)) return clinicAnswer(question)
  const food = foodSafety(pet, question)
  if (food && /食得|食唔得|食咗|可唔可以食|能不能吃|有毒|食物|可唔可以飲|飲牛奶|食/.test(question)) return food
  const known = encyclopediaAnswer(question, pet)
  if (known) return known
  if (/出街|行街|散步|公園|帶佢出|帶它出|帶牠出|外出|旅行|坐車|出門|介紹/.test(question) && /出街|行街|散步|公園|外出|旅行|坐車|出門|帶/.test(question)) return outing(pet)
  if (/飲食|食量|糧|零食|餵食|食咩好|減肥|肥胖|營養|點樣餵|怎麼餵/.test(question)) return diet(pet)
  if (food && /食/.test(question)) return food
  const topic = topicAnswer(question, pet)
  if (topic) return topic
  if (/訓練|習慣|坐下|召回|亂叫|咬人|咬東西|分離|亂屙|上廁/.test(question)) return habit(pet)
  if (/沖涼|梳毛|剪甲|修甲|刷牙|洗耳|美容|牙齒|口腔/.test(question)) return groom(pet)
  if (/中暑|好熱|天氣|落雨|冬天|夏天|寒冷|防暑/.test(question)) return weather(pet)
  if (/肚瀉|軟便|嘔吐|嘔|腸胃/.test(question)) return stomach(pet)
  if (/皮膚|甩毛|痕|抓癢|敏感/.test(question)) return skin(pet)
  if (/疫苗|杜蟲|驅蟲|跳蚤|心絲蟲|防蚤/.test(question)) return vaccine(pet)
  if (/睡眠|瞓覺|作息|瞓得多/.test(question)) return sleep(pet)
  if (/飲水|喝水|飲得/.test(question)) return water(pet)
  if (/幾多歲|老年|年紀|歲數|算老/.test(question)) return age(pet)
  return null
}
