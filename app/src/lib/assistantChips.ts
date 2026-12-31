const DOG_CHIPS = [
  '點解佢食草？',
  '點解佢震？',
  '佢可以食朱古力嗎？',
]

const CAT_CHIPS = [
  '點解佢食草？',
  '點解佢瞓咁耐？',
  '點解佢食少咗？',
]

export const ASSISTANT_CHIP_CAPTION = '常見問題'

/** Cats get the cat list; every other species uses the dog list, which does not say 狗. */
export function assistantSuggestions(species: unknown): string[] {
  return species === 'cat' ? [...CAT_CHIPS] : [...DOG_CHIPS]
}
