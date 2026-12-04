export type FoodLevel = 'toxic' | 'caution' | 'safe'

export interface FoodItem {
  name: string
  aliases: string[]
  dog: FoodLevel
  cat: FoodLevel
  note: string
}

export const FOODS: FoodItem[] = [
  { name: '朱古力', aliases: ['巧克力', 'chocolate'], dog: 'toxic', cat: 'toxic', note: '可可鹼中毒，黑朱古力最毒，可致心律不正、抽搐，即刻求醫' },
  { name: '提子／提子乾', aliases: ['葡萄', 'grape', 'raisin', '提子'], dog: 'toxic', cat: 'toxic', note: '可致急性腎衰竭，食少少都危險' },
  { name: '洋蔥', aliases: ['onion'], dog: 'toxic', cat: 'toxic', note: '破壞紅血球致溶血性貧血，熟嘅一樣毒' },
  { name: '蒜頭', aliases: ['大蒜', 'garlic'], dog: 'toxic', cat: 'toxic', note: '同洋蔥同科，毒性更強，貓特別敏感' },
  { name: '百合花', aliases: ['lily', '百合'], dog: 'caution', cat: 'toxic', note: '貓掂到花粉、咬葉、飲咗插花水都可致腎衰竭，養貓唔好擺百合' },
  { name: '木糖醇', aliases: ['xylitol', '代糖'], dog: 'toxic', cat: 'caution', note: '無糖香口膠/烘焙常見，令狗血糖急跌、肝衰竭' },
  { name: '牛油果', aliases: ['avocado', '酪梨'], dog: 'caution', cat: 'caution', note: '果肉少量 OK，核同皮有 persin，仲會哽塞' },
  { name: '咖啡因', aliases: ['咖啡', '茶', 'coffee'], dog: 'toxic', cat: 'toxic', note: '同朱古力同類刺激，心悸、震顫' },
  { name: '酒精', aliases: ['酒', 'alcohol'], dog: 'toxic', cat: 'toxic', note: '極少量都可致中毒、昏迷' },
  { name: '果仁（夏威夷豆）', aliases: ['macadamia', '夏威夷果仁'], dog: 'toxic', cat: 'caution', note: '狗食後後肢無力、嘔吐、發燒' },
  { name: '生雞蛋', aliases: ['raw egg'], dog: 'caution', cat: 'caution', note: '沙門氏菌風險＋ avidin 影響生物素吸收，煮熟先好' },
  { name: '雞蛋（熟）', aliases: ['熟蛋', 'egg'], dog: 'safe', cat: 'safe', note: '好蛋白質來源，每星期幾次冇問題' },
  { name: '骨頭（熟）', aliases: ['熟骨', 'bone'], dog: 'toxic', cat: 'caution', note: '熟骨易碎裂，刮傷腸胃或哽塞 — 唔好俾' },
  { name: '牛奶', aliases: ['milk', '奶'], dog: 'caution', cat: 'caution', note: '好多貓狗乳糖不耐，會肚瀉；寵物專用奶可以' },
  { name: '芝士', aliases: ['cheese'], dog: 'caution', cat: 'caution', note: '少量可以當獎勵，高脂高鹽唔好多' },
  { name: '蘋果', aliases: ['apple'], dog: 'safe', cat: 'safe', note: '去核去籽（籽有氰化物），切細塊' },
  { name: '香蕉', aliases: ['banana'], dog: 'safe', cat: 'safe', note: '少量 OK，高糖唔好多' },
  { name: '西瓜', aliases: ['watermelon'], dog: 'safe', cat: 'safe', note: '去籽去皮，夏天補水唔錯' },
  { name: '紅蘿蔔', aliases: ['carrot', '甘筍'], dog: 'safe', cat: 'safe', note: '生熟都得，低脂好零食' },
  { name: '西蘭花', aliases: ['broccoli'], dog: 'caution', cat: 'safe', note: '少量 OK，多咗會胃氣脹' },
  { name: '南瓜', aliases: ['pumpkin'], dog: 'safe', cat: 'safe', note: '熟南瓜蓉對腸胃好，便秘軟便兩邊都幫到' },
  { name: '雞肉（熟）', aliases: ['熟雞', 'chicken'], dog: 'safe', cat: 'safe', note: '去皮去骨無調味，最好嘅鮮食蛋白' },
  { name: '魚（熟）', aliases: ['熟魚', 'fish', '三文魚'], dog: 'safe', cat: 'safe', note: '去骨，生魚唔好（寄生蟲＋硫胺酶）' },
  { name: '花生醬', aliases: ['peanut butter'], dog: 'caution', cat: 'caution', note: '必須檢查冇木糖醇（xylitol）！有嘅話劇毒' },
  { name: '人參／中藥', aliases: ['中藥'], dog: 'toxic', cat: 'toxic', note: '唔好亂俾人類補品，成分對寵物可以好毒' },
  { name: '盆栽（綠蘿／黃金葛）', aliases: ['pothos', '綠蘿'], dog: 'caution', cat: 'toxic', note: '常見家居植物，草酸鈣結晶刺激口腔腸胃' },
  { name: '粟米（梗）', aliases: ['corn cob', '粟米芯'], dog: 'caution', cat: 'caution', note: '粟米粒 OK，但粟米梗會腸阻塞，係常見急症' },
]

export const FOOD_LEVEL = {
  toxic: { emoji: '☠️', title: '食唔得！有毒' },
  caution: { emoji: '⚠️', title: '要小心／少量先好' },
  safe: { emoji: '✅', title: '食得' },
} as const

export function lookupFood(query: string, species: string) {
  const text = query.trim().toLowerCase()
  if (!text) return null
  const item = FOODS.find((food) => food.name.toLowerCase().includes(text) || text.includes(food.name.toLowerCase()) || food.aliases.some((alias) => alias.toLowerCase().includes(text) || text.includes(alias.toLowerCase())))
  if (!item) return null
  const level: FoodLevel = species === 'cat' ? item.cat : item.dog
  return { level, ...FOOD_LEVEL[level], note: item.note, itemName: item.name }
}
