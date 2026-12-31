const EMERGENCY_CHIP = '佢而家張口呼吸，叫唔醒'
const CLINIC_CHIP = '灣仔有寵物醫院嗎？'

const DOG_CHIPS = [
  '點解佢食草？',
  '點解佢震？',
  '佢有幾多隻牙？',
  '可唔可以俾佢食人用止痛藥？',
  CLINIC_CHIP,
  EMERGENCY_CHIP,
]

const CAT_CHIPS = [
  '佢幾時先唔再大？',
  '點解佢食草？',
  '點解佢瞓咁耐？',
  '點解佢食少咗？',
  CLINIC_CHIP,
  EMERGENCY_CHIP,
]

export const ASSISTANT_CHIP_CAPTION = '常見問題'

/** Cats get the cat list; every other species uses the dog list, which does not say 狗. */
export function assistantSuggestions(species: unknown): string[] {
  return species === 'cat' ? [...CAT_CHIPS] : [...DOG_CHIPS]
}
