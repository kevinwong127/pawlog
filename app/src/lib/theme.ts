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
