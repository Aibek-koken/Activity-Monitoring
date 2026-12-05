import { describe, expect, it } from 'vitest'
import { displayQuantity, updateFilter } from './work-presentation'
import { formatDateTimeInAlmaty, formatDate } from './activity-format'

describe('shared work presentation', () => {
  it('separates unknown from measured zero', () => {
    expect(displayQuantity({ value: null, unit: 'pages' })).toBe('Not reported')
    expect(displayQuantity({ value: 0, unit: 'pages' })).toBe('0 pages')
    expect(displayQuantity({ value: '1.234', unit: 'pages' })).toBe('1.234 pages')
  })

  it('keeps mixed units separate instead of presenting a combined volume', () => {
    expect([{ value: 2, unit: 'pages' }, { value: 3, unit: 'words' }].map(displayQuantity)).toEqual(['2 pages', '3 words'])
  })

  it('keeps instants in Almaty and date-only values on their calendar date', () => {
    expect(formatDateTimeInAlmaty('2026-12-31T20:00:00Z')).toBe('Jan 1, 01:00')
    expect(formatDate('2026-12-31')).toBe('Dec 31, 2026')
  })

  it('round-trips filters through the URL while preserving unrelated parameters', () => {
    const selected = updateFilter('q=legal+brief', 'status', 'IN_PROGRESS')
    expect(new URLSearchParams(selected).get('q')).toBe('legal brief')
    expect(new URLSearchParams(selected).get('status')).toBe('IN_PROGRESS')
    expect(new URLSearchParams(updateFilter(selected, 'status', null)).get('status')).toBeNull()
  })
})
