import { describe, expect, it } from 'vitest'
import { homeTheme, sceneLabels } from './theme'

describe('homepage illustration theme', () => {
  it('follows the active pet species', () => {
    expect(homeTheme({ species: 'dog' })).toBe('dog')
    expect(homeTheme({ species: 'cat' })).toBe('cat')
  })

  it('keeps other species on a neutral paw', () => {
    for (const species of ['rabbit', 'bird', 'reptile', 'other', 'hamster']) {
      expect(homeTheme({ species })).toBe('paw')
    }
  })

  it('uses an uploaded photo instead of the generic illustration', () => {
    expect(homeTheme({ species: 'dog', photo: 'data:image/jpeg;base64,abc' })).toBe('photo')
    expect(homeTheme({ species: 'cat', photo: '   ' })).toBe('cat')
  })

  it('gives dog and cat four decorative scene captions', () => {
    expect(sceneLabels('dog')).toEqual(['食飯', '瞇覺', '散步', '沖涼'])
    expect(sceneLabels('cat')).toEqual(['食飯', '瞇覺', '玩耍', '梳毛'])
  })

  it('does not invent scene tiles for a photo or a neutral paw', () => {
    expect(sceneLabels('photo')).toEqual([])
    expect(sceneLabels('paw')).toEqual([])
    expect(sceneLabels(homeTheme({ species: 'rabbit' }))).toEqual([])
    expect(sceneLabels(homeTheme({ species: 'dog', photo: 'data:image/jpeg;base64,abc' }))).toEqual([])
  })
})
