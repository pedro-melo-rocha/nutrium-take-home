import { describe, expect, it } from 'vitest'
import { buildQuery } from './nutritionists'

describe('buildQuery', () => {
  it('returns an empty string for no params', () => {
    expect(buildQuery({})).toBe('')
  })

  it('includes free-text query and location', () => {
    expect(buildQuery({ q: 'sport' })).toBe('?q=sport')
    expect(buildQuery({ location: 'Porto' })).toBe('?location=Porto')
  })

  it('omits page 1 but keeps page > 1', () => {
    expect(buildQuery({ page: 1 })).toBe('')
    expect(buildQuery({ page: 2 })).toBe('?page=2')
  })

  it('includes per_page', () => {
    expect(buildQuery({ per_page: 5 })).toBe('?per_page=5')
  })

  it('emits lat+lng only when BOTH are present', () => {
    expect(buildQuery({ lat: 41.15, lng: -8.6 })).toContain('lat=41.15')
    expect(buildQuery({ lat: 41.15, lng: -8.6 })).toContain('lng=-8.6')
    expect(buildQuery({ lat: 41.15 })).toBe('')
    expect(buildQuery({ lng: -8.6 })).toBe('')
  })

  it('url-encodes values', () => {
    const qs = buildQuery({ q: 'a b', location: 'São' })
    expect(qs).toContain('q=a+b')
    expect(qs).toContain('location=S%C3%A3o')
  })

  it('combines params into one query string', () => {
    const qs = buildQuery({ q: 'x', location: 'Porto', page: 3, per_page: 20 })
    expect(qs.startsWith('?')).toBe(true)
    expect(qs).toContain('q=x')
    expect(qs).toContain('location=Porto')
    expect(qs).toContain('page=3')
    expect(qs).toContain('per_page=20')
  })
})
