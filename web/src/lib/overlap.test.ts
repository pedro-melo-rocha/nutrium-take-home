import { describe, expect, it } from 'vitest'
import type { AppointmentRequest } from './types'
import { findConflict } from './overlap'

function appt(
  id: number,
  starts_at: string,
  ends_at: string,
): AppointmentRequest {
  return {
    id,
    status: 'accepted',
    starts_at,
    ends_at,
    guest_name: `Guest ${id}`,
    guest_email: `guest${id}@example.com`,
    created_at: '2026-05-30T10:00:00Z',
  }
}

const request = appt(1, '2026-06-02T09:00:00Z', '2026-06-02T10:00:00Z')

describe('findConflict', () => {
  it('returns the appointment when ranges overlap', () => {
    const other = appt(2, '2026-06-02T09:30:00Z', '2026-06-02T10:30:00Z')
    expect(findConflict(request, [other])).toBe(other)
  })

  it('returns the appointment when one fully contains the other', () => {
    const other = appt(2, '2026-06-02T08:00:00Z', '2026-06-02T11:00:00Z')
    expect(findConflict(request, [other])).toBe(other)
  })

  it('treats adjacent slots as non-conflicting (half-open)', () => {
    const before = appt(2, '2026-06-02T08:00:00Z', '2026-06-02T09:00:00Z')
    const after = appt(3, '2026-06-02T10:00:00Z', '2026-06-02T11:00:00Z')
    expect(findConflict(request, [before, after])).toBeNull()
  })

  it('returns null for fully disjoint ranges', () => {
    const other = appt(2, '2026-06-02T14:00:00Z', '2026-06-02T15:00:00Z')
    expect(findConflict(request, [other])).toBeNull()
  })

  it('ignores an appointment with the same id', () => {
    const self = appt(1, '2026-06-02T09:00:00Z', '2026-06-02T10:00:00Z')
    expect(findConflict(request, [self])).toBeNull()
  })

  it('returns null on an empty list', () => {
    expect(findConflict(request, [])).toBeNull()
  })

  it('finds the conflict among several non-conflicting entries', () => {
    const a = appt(2, '2026-06-02T07:00:00Z', '2026-06-02T08:00:00Z')
    const hit = appt(3, '2026-06-02T09:45:00Z', '2026-06-02T10:15:00Z')
    const c = appt(4, '2026-06-02T11:00:00Z', '2026-06-02T12:00:00Z')
    expect(findConflict(request, [a, hit, c])).toBe(hit)
  })
})
