import type { AppointmentRequest } from './types'

export function findConflict(
  request: AppointmentRequest,
  accepted: AppointmentRequest[],
): AppointmentRequest | null {
  const start = Date.parse(request.starts_at)
  const end = Date.parse(request.ends_at)
  return (
    accepted.find(
      (a) =>
        a.id !== request.id &&
        Date.parse(a.starts_at) < end &&
        Date.parse(a.ends_at) > start,
    ) ?? null
  )
}
