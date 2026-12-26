import { describe, expect, it } from 'vitest'
import { addMonths, daysBetween, shiftDateRange } from '@/lib/dates'

describe('daysBetween', () => {
  it('counts forward and backward, and across a year boundary', () => {
    expect(daysBetween('2026-01-01', '2026-02-01')).toBe(31)
    expect(daysBetween('2026-02-01', '2026-01-01')).toBe(-31)
    expect(daysBetween('2025-12-20', '2026-01-05')).toBe(16)
    expect(daysBetween('2026-03-15', '2026-03-15')).toBe(0)
  })
})

describe('shiftDateRange', () => {
  it('moves the end date by exactly the same span as the start date', () => {
    expect(shiftDateRange('2025-01-01', '2026-01-01', '2025-02-01')).toEqual({
      startDate: '2025-02-01',
      endDate: '2026-02-01',
    })
  })

  it('shifts backwards too, for a lease recorded as starting later than it did', () => {
    expect(shiftDateRange('2025-03-01', '2026-03-01', '2025-01-01')).toEqual({
      startDate: '2025-01-01',
      endDate: '2026-01-01',
    })
  })

  it('leaves the range untouched when the start date does not actually move', () => {
    expect(shiftDateRange('2025-01-01', '2026-01-01', '2025-01-01')).toEqual({
      startDate: '2025-01-01',
      endDate: '2026-01-01',
    })
  })

  it('keeps the months granted by renewals instead of recomputing the end from the duration', () => {
    // A 12-month lease renewed twice by 6 months: its end date is 2 years out, not 1. Correcting
    // the start by one month must keep that extra year — recomputing start + durationMonths would
    // silently cancel both renewals and bring the lease back to its original expiry.
    const start = '2025-01-01'
    const durationMonths = 12
    const endAfterRenewals = addMonths(addMonths(start, durationMonths), 12)
    expect(endAfterRenewals).toBe('2027-01-01')

    const shifted = shiftDateRange(start, endAfterRenewals, '2025-02-01')
    expect(shifted.endDate).toBe('2027-02-01')
    expect(shifted.endDate).not.toBe(addMonths(shifted.startDate, durationMonths))
  })

  it('slides by an exact day count, so crossing a leap day moves the day of month by one', () => {
    // 2024-02-28 → 2024-03-01 is 2 days (29 February exists in 2024), and 2 days past 2025-02-28
    // is 2 March, not 1 March. The range keeps its exact length in days; the day of month is what
    // gives, and only for a range straddling a 29 February. Preferred over calendar-aligned
    // arithmetic, which has no sane answer for cases like 31 January + 1 month.
    expect(shiftDateRange('2024-02-28', '2025-02-28', '2024-03-01')).toEqual({
      startDate: '2024-03-01',
      endDate: '2025-03-02',
    })
  })
})
