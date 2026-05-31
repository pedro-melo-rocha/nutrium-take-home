import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import {
  formatDistance,
  formatDuration,
  formatPrice,
  formatTime,
} from './format'

describe('formatDuration', () => {
  it('shows minutes under an hour', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(5)).toBe('5 min')
  })

  it('shows whole hours without trailing minutes', () => {
    expect(formatDuration(60)).toBe('1h')
    expect(formatDuration(120)).toBe('2h')
  })

  it('shows hours and minutes when both present', () => {
    expect(formatDuration(90)).toBe('1h 30m')
    expect(formatDuration(125)).toBe('2h 5m')
  })
})

describe('formatDistance', () => {
  it('renders sub-kilometre distances in metres, rounded', () => {
    expect(formatDistance(0.85)).toBe('850 m')
    expect(formatDistance(0.1)).toBe('100 m')
    expect(formatDistance(0.0)).toBe('0 m')
  })

  it('renders kilometres with one decimal at/above 1km', () => {
    expect(formatDistance(1)).toBe('1.0 km')
    expect(formatDistance(12.34)).toBe('12.3 km')
  })
})

describe('formatPrice', () => {
  it('formats cents as EUR currency (en)', () => {
    const out = formatPrice(1250)
    expect(out).toContain('€')
    expect(out).toMatch(/12\.50/)
  })

  it('follows the active locale separator (pt)', async () => {
    await i18n.changeLanguage('pt')
    const out = formatPrice(1250)
    expect(out).toContain('€')
    expect(out).toMatch(/12,50/)
  })
})

describe('formatTime', () => {
  it('is deterministic under the pinned UTC timezone', () => {
    expect(formatTime('2026-06-02T09:05:00Z')).toMatch(/09[:.]05/)
  })
})
