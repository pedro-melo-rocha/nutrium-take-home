import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/utils'
import type { AppointmentRequest, NutritionistCard } from '../../lib/types'
import { ScheduleModal } from './ScheduleModal'

const nutritionist: NutritionistCard = {
  id: 1,
  name: 'Dr. Ana',
  title: 'Nutritionist',
  license_number: 'NUT123',
  photo_url: null,
  services: [
    {
      id: 10,
      name: 'Consulta',
      price_cents: 5000,
      location: 'Braga',
      duration_minutes: 60,
    },
  ],
}

function jsonResp(body: unknown): Response {
  return { ok: true, status: 200, json: async () => body } as Response
}

function stubRouter(active: AppointmentRequest | null) {
  const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const u = String(url)
    const method = (init?.method ?? 'GET').toUpperCase()
    if (u.includes('/appointment_requests/lookup')) return jsonResp({ active })
    if (u.endsWith('/api/v1/appointment_requests') && method === 'POST') {
      return jsonResp({ id: 99, status: 'pending' })
    }
    throw new Error(`unexpected ${method} ${u}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const posted = (m: ReturnType<typeof stubRouter>) =>
  m.mock.calls.some(([, init]) => init?.method === 'POST')

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText('Your name'), 'Jane Doe')
  await userEvent.type(screen.getByLabelText('Email'), 'jane@example.com')
  await userEvent.click(
    screen.getByRole('button', { name: 'Request appointment' }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ScheduleModal', () => {
  it('creates the request directly when the guest has no pending request', async () => {
    const fetchMock = stubRouter(null)
    renderWithProviders(
      <ScheduleModal nutritionist={nutritionist} onClose={vi.fn()} />,
    )

    await fillAndSubmit()

    await screen.findByText('Your request is pending')
    expect(posted(fetchMock)).toBe(true)
  })

  it('asks to replace an existing pending request before creating', async () => {
    const active: AppointmentRequest = {
      id: 5,
      status: 'pending',
      starts_at: '2026-06-10T09:00:00Z',
      ends_at: '2026-06-10T10:00:00Z',
      guest_name: 'Jane Doe',
      guest_email: 'jane@example.com',
      created_at: '2026-05-30T10:00:00Z',
      service: {
        id: 7,
        name: 'Consulta',
        price_cents: 5000,
        location: 'Braga',
        duration_minutes: 60,
      },
      nutritionist: { id: 2, name: 'Dr. Other' },
    }
    const fetchMock = stubRouter(active)
    renderWithProviders(
      <ScheduleModal nutritionist={nutritionist} onClose={vi.fn()} />,
    )

    await fillAndSubmit()
    
    await screen.findByText('Replace your pending request?')
    expect(posted(fetchMock)).toBe(false)

    await userEvent.click(
      screen.getByRole('button', { name: 'Replace & request' }),
    )

    await screen.findByText('Your request is pending')
    expect(posted(fetchMock)).toBe(true)
  })
})
