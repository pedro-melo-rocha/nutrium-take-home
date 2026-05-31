import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/utils'
import type { AppointmentRequest } from '../../lib/types'
import { AnswerModal } from './AnswerModal'

const request: AppointmentRequest = {
  id: 42,
  status: 'pending',
  starts_at: '2026-06-02T09:00:00Z',
  ends_at: '2026-06-02T10:00:00Z',
  guest_name: 'Sara Pinto',
  guest_email: 'sara@example.com',
  created_at: '2026-05-30T10:00:00Z',
  service: {
    id: 1,
    name: 'Consulta',
    price_cents: 5000,
    location: 'Braga',
    duration_minutes: 60,
  },
}

function stubOkFetch() {
  const fetchMock = vi.fn(
    async () =>
      ({ ok: true, status: 200, json: async () => ({}) }) as Response,
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AnswerModal', () => {
  it('PATCHes the nested accept decision and closes on success', async () => {
    const fetchMock = stubOkFetch()
    const onClose = vi.fn()
    renderWithProviders(
      <AnswerModal request={request} nutritionistId="1" onClose={onClose} />,
    )

    await userEvent.click(screen.getByRole('button', { name: /Accept/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain(
      '/api/v1/nutritionists/1/appointment_requests/42',
    )
    expect(init?.method).toBe('PATCH')
    expect(init?.body).toBe(JSON.stringify({ decision: 'accept' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('PATCHes the reject decision', async () => {
    const fetchMock = stubOkFetch()
    renderWithProviders(
      <AnswerModal request={request} nutritionistId="1" onClose={vi.fn()} />,
    )

    await userEvent.click(screen.getByRole('button', { name: /Reject/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1]?.body).toBe(
      JSON.stringify({ decision: 'reject' }),
    )
  })

  it('flags an overlapping accepted appointment and disables Accept', () => {
    const conflict: AppointmentRequest = {
      ...request,
      id: 99,
      status: 'accepted',
      starts_at: '2026-06-02T09:30:00Z',
      ends_at: '2026-06-02T10:30:00Z',
      guest_name: 'Bruno Alves',
    }
    const onViewConflict = vi.fn()
    renderWithProviders(
      <AnswerModal
        request={request}
        nutritionistId="1"
        acceptedAppointments={[conflict]}
        onViewConflict={onViewConflict}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByText('Bruno Alves', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Accept/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Reject/i })).toBeEnabled()
  })

  it('does not flag a conflict for a non-overlapping accepted appointment', () => {
    const other: AppointmentRequest = {
      ...request,
      id: 99,
      status: 'accepted',
      starts_at: '2026-06-02T11:00:00Z',
      ends_at: '2026-06-02T12:00:00Z',
      guest_name: 'Bruno Alves',
    }
    renderWithProviders(
      <AnswerModal
        request={request}
        nutritionistId="1"
        acceptedAppointments={[other]}
        onClose={vi.fn()}
      />,
    )

    expect(screen.queryByText('Bruno Alves', { exact: false })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Accept/i })).toBeEnabled()
  })

  describe('without network', () => {
    beforeEach(() => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => {
          throw new Error('fetch should not be called')
        }),
      )
    })

    it('closes when the native dialog is cancelled (Escape)', () => {
      const onClose = vi.fn()
      renderWithProviders(
        <AnswerModal request={request} nutritionistId="1" onClose={onClose} />,
      )

      
      fireEvent(
        screen.getByRole('dialog'),
        new Event('cancel', { bubbles: false, cancelable: true }),
      )
      expect(onClose).toHaveBeenCalled()
    })
  })
})
