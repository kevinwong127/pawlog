import { describe, expect, it } from 'vitest'
import { ASSISTANT_CHIP_CAPTION, assistantSuggestions } from './assistantChips'

describe('assistant suggestion chips', () => {
  it('uses three simple dog questions', () => {
    expect(assistantSuggestions('dog')).toEqual([
      '點解佢食草？',
      '點解佢震？',
      '佢可以食朱古力嗎？',
    ])
  })

  it('uses three simple cat questions', () => {
    expect(assistantSuggestions('cat')).toEqual([
      '點解佢食草？',
      '點解佢瞓咁耐？',
      '點解佢食少咗？',
    ])
  })

  it('uses the dog list for rabbit, bird, reptile, and other without saying 狗', () => {
    for (const species of ['rabbit', 'bird', 'reptile', 'other']) {
      const chips = assistantSuggestions(species)
      expect(chips).toEqual(assistantSuggestions('dog'))
      expect(chips.join('')).not.toContain('狗')
    }
  })

  it('keeps clinic and emergency prompts out of the suggestion list', () => {
    for (const species of ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other']) {
      const chips = assistantSuggestions(species)
      expect(chips).toHaveLength(3)
      expect(chips).not.toContain('灣仔有寵物醫院嗎？')
      expect(chips).not.toContain('佢而家張口呼吸，叫唔醒')
    }
  })

  it('captions the chips as common questions without a ranking claim', () => {
    expect(ASSISTANT_CHIP_CAPTION).toBe('常見問題')
    expect(ASSISTANT_CHIP_CAPTION).not.toMatch(/世界|香港|英國|5大|五大/)
  })
})
