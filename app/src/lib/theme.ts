export type HomeTheme = 'dog' | 'cat' | 'paw' | 'photo'

export function petPhoto(pet: { photo?: unknown }) {
  return typeof pet.photo === 'string' && pet.photo.trim() ? pet.photo : ''
}

export function homeTheme(pet: { species?: unknown; photo?: unknown }): HomeTheme {
  if (petPhoto(pet)) return 'photo'
  if (pet.species === 'dog') return 'dog'
  if (pet.species === 'cat') return 'cat'
  return 'paw'
}

export const DOG_SCENE_LABELS = ['食飯', '瞇覺', '散步', '沖涼'] as const
export const CAT_SCENE_LABELS = ['食飯', '瞇覺', '玩耍', '梳毛'] as const

export function sceneLabels(theme: HomeTheme): readonly string[] {
  if (theme === 'dog') return DOG_SCENE_LABELS
  if (theme === 'cat') return CAT_SCENE_LABELS
  return []
}
