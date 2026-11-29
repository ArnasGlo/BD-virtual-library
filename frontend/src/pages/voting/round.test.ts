import { expect, test } from 'vitest'
import { roundEnd, roundTitle } from './round.ts'

test.each([
  ['2026-11-01', '2026-11-30'],
  ['2026-12-01', '2026-12-31'],
  ['2027-02-01', '2027-02-28'],
  ['2028-02-01', '2028-02-29'],
])('round %s ends on %s', (month, end) => {
  expect(roundEnd(month)).toBe(end)
})

test('names the round by its month in Lithuanian', () => {
  expect(roundTitle('2026-01-01')).toBe('2026 m. sausis')
})
