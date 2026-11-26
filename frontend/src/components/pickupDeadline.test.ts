import { expect, test } from 'vitest'
import { formatPickupDeadline } from './pickupDeadline.ts'

test('shows the day before the expiry midnight', () => {
  expect(formatPickupDeadline('2026-11-26T00:00:00+02:00')).toBe('2026-11-25')
})

test('uses Vilnius summer time', () => {
  expect(formatPickupDeadline('2026-07-02T00:00:00+03:00')).toBe('2026-07-01')
})

test('reads the instant, not the written offset', () => {
  // 22:00 UTC is Vilnius midnight in winter.
  expect(formatPickupDeadline('2026-11-25T22:00:00Z')).toBe('2026-11-25')
})
