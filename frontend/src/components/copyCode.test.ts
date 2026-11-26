import { expect, test } from 'vitest'
import { isCopyCode, normalizeCode } from './copyCode.ts'

test('normalizes a typed code like the backend does', () => {
  expect(normalizeCode(' k7qx-2abc 3def-4ghj ')).toBe('K7QX2ABC3DEF4GHJ')
})

test('accepts only 16 characters from the copy code alphabet', () => {
  expect(isCopyCode('K7QX2ABC3DEF4GHJ')).toBe(true)
  expect(isCopyCode('K7QX2ABC3DEF4GH')).toBe(false)
  // 0, O, 1 and I are never used, so they can't be misread.
  expect(isCopyCode('K7QX2ABC3DEF4GH0')).toBe(false)
  expect(isCopyCode('HTTPS://VIKO.LT/')).toBe(false)
})
