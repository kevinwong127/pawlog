export type AppTab = 'home' | 'health' | 'assistant' | 'life' | 'money' | 'profile'

export interface CatalogItem {
  name: string
  how: string
  tab: AppTab
}

export interface CatalogSection {
  id: string
  icon: string
  title: string
  intro: string
  tab: AppTab
  items: CatalogItem[]
}

const item = (name: string, how: string, tab: AppTab): CatalogItem => ({ name, how, tab })

export const CATALOG: CatalogSection[] = [
  {
    id: 'wall', icon: '🐾', title: '寵物總表', intro: '多寵家庭嘅指揮中心', tab: 'home',
    items: [
      item('格仔牆', '頂行撳「全部」，一頁睇晒所有寵物：相、狀態、今日事。撳卡切換。', 'home'),
      item('狀態徽章', '每隻可設健康、觀察中、隔離中、寄養中。隔離中排最前。', 'home'),
      item('搜尋同篩選', '打名即搵，或者淨睇某一種狀態。', 'home'),
      item('寵物相片', '卡片上載相，會出現喺總表同走失卡。', 'home'),
    ],
  },
  {
    id: 'home', icon: '🏠', title: '首頁今日待辦', intro: '一開 App 就知道今日要做乜', tab: 'home',
    items: [
      item('藥物打卡', '設咗時間之後，首頁有早藥夜藥。餵完撳已食，會計準時率。', 'home'),
      item('智能提醒', '體重未磅、呼吸未量、疫苗到期、糧倉告急、護理到期，App 自己提。', 'home'),
      item('快速記錄', '首頁可以記呼吸、便便、體重。', 'home'),
      item('今日未記', '首頁列出今日未寫低的項目，一撳就記，亦可以補尋日。', 'home'),
    ],
  },
  {
    id: 'aid', icon: '🩺', title: '助手', intro: '問病、記錄、記帳、查數', tab: 'assistant',
    items: [
      item('確認卡', '記錄同記帳會先出確認卡，你撳確認先寫入。', 'assistant'),
      item('引導式問診', '唔識問？三步揀症狀、幾時開始、食慾精神。', 'assistant'),
      item('講嘢記錄', '撳咪高峰用廣東話講。呢個瀏覽器冇語音就會講明。', 'assistant'),
      item('影相問', '影便便、皮膚、收據或藥袋。睇到就會先出確認卡，你確認先寫入。未開相片分析就可以打字講。', 'assistant'),
      item('急症安全網', '一講呼吸困難、叫唔醒、抽搐，即刻叫你去獸醫。', 'assistant'),
    ],
  },
  {
    id: 'health', icon: '🏥', title: '醫療', intro: '病歷、監測、個案、報告', tab: 'health',
    items: [
      item('健康記錄', '體重、體溫、食量、飲水、睡眠、藥物、美容、日記、便便、尿尿、呼吸。', 'health'),
      item('健康趨勢圖', '體重、飲水、運動、睡眠，再加上呼吸率。一日多次會按日合計。', 'health'),
      item('複製尋日', '一撳將尋日嘅記錄抄去今日。', 'health'),
      item('每日監測表', '早藥、夜藥、呼吸、便尿、進食、特別事項，可以列印俾醫生。', 'health'),
      item('個案跟進', '長期病開個案，問答歸入同一個案。', 'health'),
      item('疫苗記錄', '常見疫苗一撳快揀，自動計下次，到期前 14 日提醒。', 'health'),
      item('一鍵獸醫報告', '體重曲線、近日時間軸、藥物、過敏。可列印同 WhatsApp。', 'health'),
      item('英文轉介信', '同一份報告可以轉做 Veterinary Referral Letter。', 'health'),
    ],
  },
  {
    id: 'life', icon: '🦴', title: '生活', intro: '飲食、護理、運動', tab: 'life',
    items: [
      item('兩餐打卡', '朝餐晚餐：食晒、一半、唔食。連續兩餐唔食會問你要唔要分析。', 'life'),
      item('糧倉', '入袋糧，日日計仲夠食幾多日。剩 10 日提醒買糧。', 'life'),
      item('護理週期', '洗澡、修甲、剪毛、刷牙、洗耳。到期會變橙。', 'life'),
      item('食唔食得', '輸入提子、朱古力、南瓜，即刻知有毒定安全。', 'life'),
      item('散步計時', '開始同完成，自動記分鐘。狗嘅今週目標係 315 分鐘。', 'life'),
      item('召回訓練', '四星期課程、召回哨同成功率日誌。', 'life'),
    ],
  },
  {
    id: 'money', icon: '💰', title: '記帳', intro: '毛孩使費', tab: 'money',
    items: [
      item('記一筆', '糧食、醫療、美容、玩具、日用品、保險。本月總數同分類圖會更新。', 'money'),
      item('醫療儲備金', '設目標，儲一筆，睇進度。', 'money'),
      item('寵物保險', '公司、計劃、保障額、自費百分比、續保日。', 'money'),
      item('理賠估算器', '入獸醫單金額，即刻計預計賠幾多、自己畀幾多。', 'money'),
    ],
  },
  {
    id: 'profile', icon: '⚙️', title: '檔案與共享', intro: '證件、分享、私隱', tab: 'profile',
    items: [
      item('證件及醫療資料', '相、晶片、狗牌、毛色、過敏、絕育、獸醫電話。', 'profile'),
      item('快照連結', '醫院 link 同保姆 link。資料喺條 link 入面，唔經伺服器。', 'profile'),
      item('走失協尋卡', '相、晶片、特徵、你嘅電話，可以列印同分享。', 'profile'),
      item('CSV 匯出', '健康記錄同開支可以匯出。', 'profile'),
      item('清除示範', '已經標明示範嘅寵物可以一次過清除。你自己嘅毛孩唔會刪。', 'profile'),
    ],
  },
]

export function searchCatalog(query: string) {
  const text = query.trim().toLowerCase()
  if (!text) return CATALOG
  return CATALOG.map((section) => ({
    ...section,
    items: section.items.filter((entry) => `${section.title} ${entry.name} ${entry.how}`.toLowerCase().includes(text)),
  })).filter((section) => section.items.length > 0 || section.title.toLowerCase().includes(text))
}
