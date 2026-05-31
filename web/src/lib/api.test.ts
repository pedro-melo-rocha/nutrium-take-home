import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch } from './api'

function mockFetch(response: Partial<Response> & { jsonBody?: unknown }) {
  const fn = vi.fn(async () => {
    const { jsonBody, ...rest } = response
    return {
      json: async () => {
        if (jsonBody === undefined) throw new SyntaxError('not json')
        return jsonBody
      },
      ...rest,
    } as Response
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiFetch', () => {
  it('returns parsed JSON on success and sends a JSON content-type', async () => {
    const fetchMock = mockFetch({ ok: true, status: 200, jsonBody: { id: 7 } })

    const data = await apiFetch<{ id: number }>('/api/v1/thing')

    expect(data).toEqual({ id: 7 })
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/api/v1/thing')
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe(
      'application/json',
    )
  })

  it('merges caller headers and method', async () => {
    const fetchMock = mockFetch({ ok: true, status: 200, jsonBody: {} })

    await apiFetch('/x', { method: 'PATCH', headers: { 'X-Test': '1' } })

    const init = fetchMock.mock.calls[0][1]
    expect(init?.method).toBe('PATCH')
    const headers = init?.headers as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers['X-Test']).toBe('1')
  })

  it('returns undefined for 204 without reading a body', async () => {
    const fetchMock = mockFetch({ ok: true, status: 204 })
    // json would throw (no jsonBody) — proving 204 short-circuits before parsing.
    const out = await apiFetch('/x')
    expect(out).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('maps a structured error body to ApiError (status/code/message)', async () => {
    mockFetch({
      ok: false,
      status: 422,
      jsonBody: { error: { code: 'validation_failed', message: 'Bad input' } },
    })

    const err = await apiFetch('/x').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(422)
    expect(err.code).toBe('validation_failed')
    expect(err.message).toBe('Bad input')
  })

  it('falls back to defaults when the error body is not JSON', async () => {
    mockFetch({ ok: false, status: 500 }) // json() throws

    const err = await apiFetch('/x').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(500)
    expect(err.code).toBe('http_error')
    expect(err.message).toBe('Request failed (500)')
  })

  it('falls back to defaults when the error JSON lacks an error field', async () => {
    mockFetch({ ok: false, status: 400, jsonBody: { whatever: true } })

    const err = await apiFetch('/x').catch((e) => e)
    expect(err.code).toBe('http_error')
    expect(err.message).toBe('Request failed (400)')
  })
})
