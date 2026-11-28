// The backend accepts an ISBN-10 or ISBN-13 without hyphens or spaces (IsbnFormat.Pattern); people type and paste
// them with both.
const isbnPattern = /^(\d{9}[\dX]|\d{13})$/

export function cleanIsbn(value: string) {
  return value.replace(/[\s-]/g, '').toUpperCase()
}

export function isIsbn(value: string) {
  return isbnPattern.test(value)
}

// A suggestion's "link or ISBN" pre-fills the ISBN field only when it is one; a link stays in the suggestion.
export function isbnFrom(linkOrIsbn: string | null) {
  const cleaned = cleanIsbn(linkOrIsbn ?? '')
  return isIsbn(cleaned) ? cleaned : ''
}
