import { lookupFood } from './foods'
import { speciesMeta, type Pet } from './types'

const CLOSER = '以上係家居參考，唔能夠取代獸醫診斷，我亦唔會幫你確診。'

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
    CLOSER,
  ].filter(Boolean).join('\n')
}

function diet(pet: Pet) {
  return [
    `${pet.name} 嘅日常飲食，以完整寵物糧做主食，份量跟包裝同體態，唔好用人嘅餸菜當正餐。`,
    '零食唔好超過一日熱量大約一成。轉糧用幾日慢慢混，唔好一日換晒。',
    '洋蔥、蒜、朱古力、提子、木糖醇唔好俾。拿唔準某一樣，直接講個名，我再講食得定要避開。',
    pet.conditions.includes('心臟病') ? '心臟病毛孩唔好自己改做低鹽或者處方糧，跟獸醫同處方糧。' : '',
    fileAside(pet),
    CLOSER,
  ].filter(Boolean).join('\n')
}

function foodSafety(pet: Pet, question: string) {
  const found = lookupFood(question, String(pet.species))
  if (!found) return null
  const lead = found.level === 'toxic'
    ? `${found.itemName}對${kindLabel(pet)}唔好食。${found.note}`
    : found.level === 'caution'
      ? `${found.itemName}要小心。${found.note}`
      : `${found.itemName}一般可以少量。${found.note}`
  const urgent = found.level === 'toxic'
    ? `如果 ${pet.name} 已經食咗，唔好等佢自己好，聯絡獸醫或者急症診所，講明食咗咩、大概幾多、幾時。`
    : `觀察 ${pet.name} 嘅精神、嘔吐同便便。有不適就問獸醫，唔好自己灌人用藥。`
  return [lead, urgent, CLOSER].join('\n')
}

function habit(pet: Pet) {
  return [
    `幫 ${pet.name} 建習慣，一次只練一樣，每次幾分鐘，做得到就即刻獎勵。`,
    '想要嘅行為出現先獎勵，唔好用嚇或者打。亂叫、跳上去，多數係想得到你反應，你轉過身、等佢靜低再理佢。',
    '分離時先由幾分鐘開始，留低有氣味嘅物件，唔好出門同返屋都大叫。',
    '屋企規則人人一致，例如上不上梳化，先講定。',
    fileAside(pet),
    CLOSER,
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
    CLOSER,
  ].join('\n')
}

function weather(pet: Pet) {
  return [
    `天氣差就縮短 ${pet.name} 嘅戶外時間。`,
    '熱：路面用手背試，燙就唔好行。帶水，唔好留喺車入面，即使開條窗。喘、流口水、行路不穩可能係中暑，移到陰涼處並即刻聯絡獸醫。',
    '雨同冷：抹乾腳同肚，細隻或者短毛加一件乾爽覆蓋，返到屋企先好除。',
    fileAside(pet),
    CLOSER,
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
    CLOSER,
  ].join('\n')
}

function vaccine(pet: Pet) {
  return [
    `${pet.name} 嘅疫苗、杜蟲同防蚤跟獸醫時間表，唔好用其他人嘅藥或者網上劑量。`,
    '出門前確認核心疫苗同寄生蟲預防未過期，尤其係草地同多狗嘅地方。',
    '打針之後當日唔好長途或者沖涼，觀察精神同針口。腫得厲害、呼吸唔順或者面腫，聯絡診所。',
    CLOSER,
  ].join('\n')
}

function sleep(pet: Pet) {
  return [
    `${pet.name} 需要一個固定、靜、唔當通道嘅瞓覺位。`,
    kindLabel(pet) === '貓' ? '貓一日瞓好耐係正常，但突然躲起、叫唔醒或者完全唔食就唔係普通瞌睡。' : '成日狗要有足夠休息。夜間頻頻起身、喘或者咳，第二日問獸醫，唔好當佢作怪。',
    '作息盡量固定。臨瞓唔好劇烈追逐。',
    CLOSER,
  ].join('\n')
}

function water(pet: Pet) {
  return [
    `${pet.name} 全日都要有乾淨水，出街亦要帶。`,
    '飲得突然多或者突然少，記低大概幾多，連同食慾同便便一齊睇。我唔會喺冇紀錄時估毫升。',
    '長時間完全唔飲，或者飲完就嘔，聯絡獸醫。',
    CLOSER,
  ].join('\n')
}

function age(pet: Pet) {
  const born = pet.birthday ? `檔案生日係 ${pet.birthday}。` : '檔案未有生日。你可以喺檔案補上，之後我先按年齡講。'
  const band = pet.species === 'cat'
    ? '貓大約 11 歲後多當老年，7 歲起可以當進入中年，每年體檢一次，老年可以更密。'
    : pet.species === 'dog'
      ? '狗嘅老年視乎體型：細型大約 10 歲，大型可以 6 至 7 歲已經要當長輩。中年開始每年體檢，老年留意體重、牙同活動。'
      : `${kindLabel(pet)}嘅老年差好遠，以獸醫講嘅年齡做準，唔好用狗貓歲數直接套。`
  return [`${pet.name} ${born}`, band, '老年唔等於唔好出街，只係路程短啲、觀察密啲。', CLOSER].join('\n')
}

const PLACES = ['灣仔', '銅鑼灣', '中環', '金鐘', '北角', '鰂魚涌', '太古', '筲箕灣', '柴灣', '天后', '炮台山', '跑馬地', '香港仔', '鴨脷洲', '黃竹坑', '薄扶林', '堅尼地城', '西營盤', '上環', '旺角', '油麻地', '尖沙咀', '佐敦', '深水埗', '長沙灣', '荔枝角', '美孚', '九龍塘', '樂富', '黃大仙', '鑽石山', '彩虹', '觀塘', '牛頭角', '藍田', '油塘', '將軍澳', '沙田', '大圍', '馬鞍山', '大埔', '粉嶺', '上水', '元朗', '天水圍', '屯門', '荃灣', '葵涌', '青衣', '東涌', '愉景灣']

function clinicAnswer(question: string, pet: Pet) {
  const place = PLACES.find((name) => question.includes(name)) ?? ''
  const vet = [pet.vetName, pet.vetPhone].filter(Boolean).join(' ')
  return [
    place ? `${place}有獸醫診所，亦有寵物醫院。` : '香港各區都有獸醫診所同寵物醫院。',
    '我唔會估邊一間、地址或者開放時間，呢啲要即時核對。',
    place
      ? `可以用地圖搜「${place} 獸醫」或者「${place} 寵物醫院」，再打電話問而家開唔開、收唔收急症。`
      : '可以用地圖搜附近嘅獸醫，再打電話問而家開唔開、收唔收急症。',
    vet ? `${pet.name} 檔案寫住獸醫：${vet}。可以先打呢個電話問。` : `${pet.name} 檔案未有獸醫名同電話。`,
    pet.conditions.length ? `檔案有：${pet.conditions.join('、')}。去診所要講。` : '',
    pet.meds.length ? `而家藥物：${pet.meds.map((med) => med.name).join('、')}。去之前帶埋藥名或者藥袋。` : '',
    pet.allergies ? `過敏：${pet.allergies}。去到要講。` : '',
    '如果而家呼吸困難、張口呼吸、叫唔醒、抽搐、完全唔食或者大量出血，唔好再等，直接去有 24 小時服務嘅獸醫。',
    CLOSER,
  ].filter(Boolean).join('\n')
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
    fileAside(pet),
    CLOSER,
  ].filter(Boolean).join('\n')
}

/** A practical answer for an open pet question that has no prepared topic. */
export function openPetAnswer(question: string, pet: Pet) {
  if (/醫院|診所|獸醫/.test(question)) return clinicAnswer(question, pet)
  if (/新屋|新環境|搬屋|適應/.test(question)) return settleAnswer(pet)
  const kind = kindLabel(pet)
  return [
    `你問：「${question}」`,
    `就 ${pet.name} 呢隻${kind}，我按呢條問題答，唔會改講另一段日常照顧。`,
    pet.conditions.length ? `檔案有：${pet.conditions.join('、')}。` : `${pet.name} 檔案未有長期病。`,
    pet.meds.length ? `而家藥物：${pet.meds.map((med) => med.name).join('、')}。` : '檔案未有長期藥物。',
    pet.allergies ? `過敏：${pet.allergies}。` : '',
    pet.vetName || pet.vetPhone ? `獸醫：${[pet.vetName, pet.vetPhone].filter(Boolean).join(' ')}。` : '',
    '我唔會估檔案冇寫嘅數字，亦唔會估診所名、地址或者開放時間。',
    '你可以再講想知邊一部分，我會跟住呢條問題答。',
    CLOSER,
  ].filter(Boolean).join('\n')
}

/** Hand-written companion answer for a pet-care topic, or null if this question is not one of those topics. */
export function guideForQuestion(question: string, pet: Pet) {
  const food = foodSafety(pet, question)
  if (food && /食得|食唔得|食咗|可唔可以食|能不能吃|有毒|食物/.test(question)) return food
  if (/出街|行街|散步|公園|帶佢出|帶它出|帶牠出|外出|旅行|坐車|出門|介紹/.test(question) && /出街|行街|散步|公園|外出|旅行|坐車|出門|帶/.test(question)) return outing(pet)
  if (/飲食|食量|糧|零食|餵食|食咩好|減肥|肥胖|營養|點樣餵|怎麼餵/.test(question)) return diet(pet)
  if (food && /食/.test(question)) return food
  if (/醫院|診所|獸醫診所|寵物醫院/.test(question)) return clinicAnswer(question, pet)
  if (/新屋|新環境|搬屋|適應/.test(question)) return settleAnswer(pet)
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
