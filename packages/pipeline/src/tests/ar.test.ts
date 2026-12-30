import { expect, it } from 'vitest'
import { årSedan } from '../ar'

it('årSedan tar med det nya året från 1 januari', () => {
  expect(årSedan(2024, new Date(2026, 11, 31))).toEqual(['2024', '2025', '2026'])
  expect(årSedan(2024, new Date(2027, 0, 1))).toEqual(['2024', '2025', '2026', '2027'])
})
