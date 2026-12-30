export type FoodLevel = 'toxic' | 'caution' | 'safe'

export interface FoodItem {
  name: string
  aliases: string[]
  dog: FoodLevel
  cat: FoodLevel
  note: string
  dogNote?: string
  catNote?: string
}

export const FOODS: FoodItem[] = [
  { name: '朱古力', aliases: ['巧克力', 'chocolate'], dog: 'toxic', cat: 'toxic', note: '可可鹼中毒，黑朱古力最毒，可致心律不正、抽搐，即刻求醫' },
  { name: '提子／提子乾', aliases: ['葡萄', 'grape', 'raisin', '提子'], dog: 'toxic', cat: 'toxic', note: '可致急性腎衰竭，食少少都危險', dogNote: '狗食提子或提子乾可致腎衰竭，食少少都危險', catNote: '狗嘅腎衰竭個案較明確。貓都唔好餵提子或提子乾；如果已經食咗，要問獸醫' },
  { name: '洋蔥', aliases: ['onion'], dog: 'toxic', cat: 'toxic', note: '破壞紅血球致溶血性貧血，熟嘅一樣毒' },
  { name: '蒜頭', aliases: ['大蒜', '蒜', 'garlic'], dog: 'toxic', cat: 'toxic', note: '同洋蔥同科，毒性更強，貓特別敏感' },
  { name: '百合花', aliases: ['lily', '百合'], dog: 'safe', cat: 'toxic', note: '貓掂到花粉、咬葉、飲咗插花水都可致腎衰竭，養貓唔好擺百合', dogNote: 'ASPCA 列明百合（Lilium）對狗唔係有毒植物。貓就唔可以掂花粉、咬葉或者飲插花水', catNote: '貓掂到花粉、咬葉、飲咗插花水都可致腎衰竭，養貓唔好擺百合' },
  { name: '木糖醇', aliases: ['xylitol', '代糖'], dog: 'toxic', cat: 'caution', note: '無糖香口膠/烘焙常見，令狗血糖急跌、肝衰竭' },
  { name: '牛油果', aliases: ['avocado', '酪梨'], dog: 'caution', cat: 'caution', note: 'ASPCA 冇將牛油果列做狗貓主要食物毒素。核可以哽塞，唔好俾' },
  { name: '咖啡因', aliases: ['咖啡', '茶', 'coffee'], dog: 'toxic', cat: 'toxic', note: '同朱古力同類刺激，心悸、震顫' },
  { name: '酒精', aliases: ['酒精', '啤酒', '紅酒', '白酒', '飲酒', 'alcohol'], dog: 'toxic', cat: 'toxic', note: '極少量都可致中毒、昏迷' },
  { name: '果仁（夏威夷豆）', aliases: ['macadamia', '夏威夷果仁', '夏威夷果', '夏威夷豆'], dog: 'toxic', cat: 'caution', note: '狗食後後肢無力、嘔吐、發燒' },
  { name: '生雞蛋', aliases: ['raw egg', '生蛋', '生雞蛋'], dog: 'caution', cat: 'caution', note: '沙門氏菌風險＋ avidin 影響生物素吸收，煮熟先好' },
  { name: '雞蛋（熟）', aliases: ['熟蛋', '雞蛋', '烚蛋', 'egg'], dog: 'safe', cat: 'safe', note: '好蛋白質來源，每星期幾次冇問題' },
  { name: '骨頭（熟）', aliases: ['熟骨', '熟骨頭', 'bone'], dog: 'toxic', cat: 'toxic', note: '熟骨易碎裂，刮傷腸胃或哽塞 — 唔好俾' },
  { name: '牛奶', aliases: ['milk', '奶'], dog: 'caution', cat: 'caution', note: '好多貓狗乳糖不耐，會肚瀉；寵物專用奶可以' },
  { name: '芝士', aliases: ['cheese'], dog: 'caution', cat: 'caution', note: '少量可以當獎勵，高脂高鹽唔好多' },
  { name: '蘋果', aliases: ['apple'], dog: 'safe', cat: 'safe', note: '去核去籽（籽有氰化物），切細塊' },
  { name: '香蕉', aliases: ['banana'], dog: 'safe', cat: 'safe', note: '少量 OK，高糖唔好多' },
  { name: '西瓜', aliases: ['watermelon'], dog: 'safe', cat: 'safe', note: '去籽去皮，夏天補水唔錯' },
  { name: '紅蘿蔔', aliases: ['carrot', '甘筍'], dog: 'safe', cat: 'safe', note: '生熟都得，低脂好零食' },
  { name: '西蘭花', aliases: ['broccoli'], dog: 'safe', cat: 'safe', note: 'ASPCA 列做可以少量分享嘅蔬菜，切細塊，唔好加調味' },
  { name: '南瓜', aliases: ['pumpkin'], dog: 'safe', cat: 'safe', note: '熟南瓜蓉對腸胃好，便秘軟便兩邊都幫到' },
  { name: '雞肉（熟）', aliases: ['熟雞', '雞肉', '雞胸', '雞胸肉', 'chicken'], dog: 'safe', cat: 'safe', note: '去皮去骨無調味，最好嘅鮮食蛋白' },
  { name: '魚（熟）', aliases: ['熟魚', 'fish', '三文魚', '食魚'], dog: 'safe', cat: 'safe', note: '熟魚要去骨。生魚有細菌風險，唔好俾' },
  { name: '吞拿魚', aliases: ['吞拿魚', 'tuna'], dog: 'caution', cat: 'caution', note: '可以少量，唔好日日食，水銀較高' },
  { name: '花生醬', aliases: ['peanut butter'], dog: 'caution', cat: 'caution', note: '必須檢查冇木糖醇（xylitol）！有嘅話劇毒' },
  { name: '人參／中藥', aliases: ['中藥', '人參'], dog: 'toxic', cat: 'toxic', note: '唔好亂俾人類補品，成分對寵物可以好毒' },
  { name: '盆栽（綠蘿／黃金葛）', aliases: ['pothos', '綠蘿', '黃金葛'], dog: 'toxic', cat: 'toxic', note: 'ASPCA 列明對狗同貓都有毒，草酸鈣會刺激口腔，可致流口水、嘔吐' },
  { name: '粟米（梗）', aliases: ['corn cob', '粟米芯', '粟米梗'], dog: 'caution', cat: 'caution', note: '粟米粒 OK，但粟米梗會腸阻塞，係常見急症' },
  { name: '粟米', aliases: ['粟米', '玉米', 'corn'], dog: 'safe', cat: 'safe', note: '粟米粒少量可以，粟米梗唔好俾' },
  { name: '奇異果', aliases: ['奇異果', 'kiwi'], dog: 'safe', cat: 'safe', note: 'ASPCA 列做可以分享嘅水果，去皮，少量' },
  { name: '芒果', aliases: ['芒果', 'mango'], dog: 'safe', cat: 'caution', note: '去皮去核，果肉少量可以。核會哽塞，唔好俾佢食。' },
  { name: '葡萄', aliases: ['提子乾', '葡萄乾'], dog: 'toxic', cat: 'toxic', note: '可致急性腎衰竭，食少少都危險', dogNote: '狗食提子或提子乾可致腎衰竭，食少少都危險', catNote: '狗嘅腎衰竭個案較明確。貓都唔好餵提子或提子乾；如果已經食咗，要問獸醫' },
  { name: '番茄', aliases: ['番茄', '蕃茄', 'tomato'], dog: 'caution', cat: 'caution', note: '熟透果肉少量先好，葉同未熟果唔好俾' },
  { name: '薯仔', aliases: ['薯仔', '馬鈴薯', 'potato'], dog: 'caution', cat: 'caution', note: '生薯同薯皮唔好俾，煮熟無調味先可以少量' },
  { name: '車厘子', aliases: ['車厘子', '櫻桃', 'cherry'], dog: 'caution', cat: 'caution', note: '去核先好，核有氰化物而且會哽塞' },
  { name: '藍莓', aliases: ['藍莓', 'blueberry'], dog: 'safe', cat: 'safe', note: '少量可以，清洗乾淨' },
  { name: '士多啤梨', aliases: ['士多啤梨', '草莓', 'strawberry'], dog: 'safe', cat: 'safe', note: '少量可以，切細塊' },
  { name: '生魚', aliases: ['生魚', '刺身', 'raw fish'], dog: 'caution', cat: 'caution', note: '有寄生蟲同硫胺酶風險，煮熟去骨先好' },
  { name: '生肉', aliases: ['生肉', 'raw meat'], dog: 'caution', cat: 'caution', note: '有細菌風險，唔好當日常主食' },
  { name: '雞骨', aliases: ['雞骨'], dog: 'toxic', cat: 'toxic', note: '骨頭易碎裂，刮傷腸胃或哽塞，唔好俾' },
  { name: '豬骨', aliases: ['豬骨'], dog: 'toxic', cat: 'toxic', note: '骨頭易碎裂，刮傷腸胃或哽塞，唔好俾' },
  { name: '香口膠', aliases: ['香口膠', '口香糖'], dog: 'toxic', cat: 'caution', note: '好多無糖香口膠有木糖醇，狗食咗好危險' },
  { name: '合桃', aliases: ['合桃', '核桃', 'walnut'], dog: 'caution', cat: 'caution', note: '高脂，發霉合桃更危險，唔好當日常零食' },
  { name: '青瓜', aliases: ['青瓜', '黃瓜', 'cucumber'], dog: 'safe', cat: 'safe', note: '切細塊，少量可以' },
  { name: '番薯', aliases: ['番薯', '紅薯'], dog: 'safe', cat: 'safe', note: '煮熟無調味，少量可以' },
  { name: '蜂蜜', aliases: ['蜂蜜', 'honey'], dog: 'caution', cat: 'caution', note: '高糖，唔好多' },
  { name: '乳酪', aliases: ['乳酪', '乳酪', 'yogurt'], dog: 'caution', cat: 'caution', note: '好多貓狗乳糖不耐，少量無糖先好' },
  { name: '雪糕', aliases: ['雪糕', '冰淇淋', 'ice cream'], dog: 'caution', cat: 'caution', note: '高糖高脂，好多有乳糖，唔好當日常' },
  { name: '杜鵑', aliases: ['杜鵑', 'azalea'], dog: 'toxic', cat: 'toxic', note: '葉同花都有毒，唔好俾寵物咬' },
  { name: '水仙', aliases: ['水仙', 'daffodil'], dog: 'toxic', cat: 'toxic', note: '球莖最毒，唔好擺喺寵物咬得到嘅地方' },
  { name: '蘆薈', aliases: ['蘆薈', 'aloe'], dog: 'toxic', cat: 'toxic', note: 'ASPCA 列明對狗同貓都有毒，可致嘔吐、冇精神同肚瀉' },
  { name: '麵包', aliases: ['麵包', 'bread'], dog: 'caution', cat: 'caution', note: '普通焗熟麵包少量可以。生麵糰會喺胃入面發大，仲會產生酒精，唔好俾。提子乾麵包同木糖醇烘焙唔好俾' },
  { name: '榴槤', aliases: ['榴槤', '榴槤肉', 'durian'], dog: 'caution', cat: 'caution', note: '高脂高糖，少量先好。核同殼唔好俾' },
  { name: '椰子', aliases: ['椰子', '椰子肉', '椰子水'], dog: 'caution', cat: 'caution', note: '椰子水同少量椰子肉可以，唔好俾大量，亦唔好俾殼' },
  { name: '花生', aliases: ['花生'], dog: 'caution', cat: 'caution', note: '無鹽、無木糖醇先可以少量。唔好連殼，亦唔好當日常' },
  { name: '生牛肉', aliases: ['生牛肉'], dog: 'caution', cat: 'caution', note: '生肉有細菌風險。煮熟、無調味先好' },
  { name: '雞翼骨', aliases: ['雞翼骨', '雞翼'], dog: 'toxic', cat: 'toxic', note: '雞翼骨易碎裂，刮傷腸胃或哽塞，唔好俾' },
]

export const FOOD_LEVEL = {
  toxic: { emoji: '☠️', title: '食唔得！有毒' },
  caution: { emoji: '⚠️', title: '要小心／少量先好' },
  safe: { emoji: '✅', title: '食得' },
} as const

export function lookupFood(query: string, species: string) {
  const text = query.trim().toLowerCase()
  if (!text) return null
  let item: FoodItem | null = null
  let best = 0
  for (const food of FOODS) {
    const labels = [food.name, ...food.aliases]
    for (const label of labels) {
      const needle = label.toLowerCase()
      if (needle.length > best && (text.includes(needle) || needle.includes(text))) {
        item = food
        best = needle.length
      }
    }
  }
  if (!item) return null
  const level: FoodLevel = species === 'cat' ? item.cat : item.dog
  const note = species === 'cat' ? (item.catNote ?? item.note) : (item.dogNote ?? item.note)
  return { level, ...FOOD_LEVEL[level], note, itemName: item.name }
}
