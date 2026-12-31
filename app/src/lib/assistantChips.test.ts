import { describe, expect, it } from 'vitest'
import { ASSISTANT_CHIP_CAPTION, assistantSuggestions } from './assistantChips'

describe('assistant suggestion chips', () => {
  it('uses the common dog questions and keeps the emergency chip', () => {
    expect(assistantSuggestions('dog')).toEqual([
      '點解佢食草？',
      '點解佢震？',
      '佢有幾多隻牙？',
      '可唔可以俾佢食人用止痛藥？',
      '灣仔有寵物醫院嗎？',
      '佢而家張口呼吸，叫唔醒',
    ])
  })

  it('uses the common cat questions and keeps the emergency chip', () => {
    expect(assistantSuggestions('cat')).toEqual([
      '佢幾時先唔再大？',
      '點解佢食草？',
      '點解佢瞓咁耐？',
      '點解佢食少咗？',
      '灣仔有寵物醫院嗎？',
      '佢而家張口呼吸，叫唔醒',
    ])
  })

  it('uses the dog list for rabbit, bird, reptile, and other without saying 狗', () => {
    for (const species of ['rabbit', 'bird', 'reptile', 'other']) {
      const chips = assistantSuggestions(species)
      expect(chips).toEqual(assistantSuggestions('dog'))
      expect(chips.join('')).not.toContain('狗')
      expect(chips.at(-1)).toBe('佢而家張口呼吸，叫唔醒')
    }
  })

  it('captions the chips as common questions without a ranking claim', () => {
    expect(ASSISTANT_CHIP_CAPTION).toBe('常見問題')
    expect(ASSISTANT_CHIP_CAPTION).not.toMatch(/世界|香港|英國|5大|五大/)
  })
})
