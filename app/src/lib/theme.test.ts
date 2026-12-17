import { describe, expect, it } from 'vitest'
import { homeTheme } from './theme'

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
})
