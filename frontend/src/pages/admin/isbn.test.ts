import { expect, test } from 'vitest'
import { cleanIsbn, isbnFrom, isIsbn } from './isbn.ts'

test('cleanIsbn drops hyphens and spaces and upper-cases the X check digit', () => {
  expect(cleanIsbn('978-0-593-13520-4')).toBe('9780593135204')
  expect(cleanIsbn(' 0 306 40615 x ')).toBe('030640615X')
})

test('isIsbn accepts 10 or 13 digits, with X only as the last of 10', () => {
  expect(isIsbn('9780593135204')).toBe(true)
  expect(isIsbn('030640615X')).toBe(true)
  expect(isIsbn('03064061X5')).toBe(false)
  expect(isIsbn('97805931352')).toBe(false)
  expect(isIsbn('')).toBe(false)
})

test('isbnFrom takes an ISBN from a suggestion but leaves links out', () => {
  expect(isbnFrom('978-0-593-13520-4')).toBe('9780593135204')
  expect(isbnFrom('https://www.knygos.lt/lt/knygos/petro-imperatore')).toBe('')
  expect(isbnFrom(null)).toBe('')
})
