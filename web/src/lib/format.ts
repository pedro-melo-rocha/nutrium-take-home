import i18n from '../i18n'

const LOCALE: Record<string, string> = {
  en: 'en-US',
  pt: 'pt-PT',
}

function locale(): string {
  return LOCALE[i18n.language] ?? 'en-US'
}

const priceFmt: Record<string, Intl.NumberFormat> = {}
const dateTimeFmt: Record<string, Intl.DateTimeFormat> = {}
const dateFmt: Record<string, Intl.DateTimeFormat> = {}
const timeFmt: Record<string, Intl.DateTimeFormat> = {}

for (const loc of Object.values(LOCALE)) {
  priceFmt[loc] = new Intl.NumberFormat(loc, {
    style: 'currency',
    currency: 'EUR',
  })
  dateTimeFmt[loc] = new Intl.DateTimeFormat(loc, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  dateFmt[loc] = new Intl.DateTimeFormat(loc, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  timeFmt[loc] = new Intl.DateTimeFormat(loc, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatPrice(cents: number): string {
  return priceFmt[locale()].format(cents / 100)
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function formatDateTime(iso: string): string {
  return dateTimeFmt[locale()].format(new Date(iso))
}

export function formatDate(iso: string): string {
  return dateFmt[locale()].format(new Date(iso))
}

export function formatTime(iso: string): string {
  return timeFmt[locale()].format(new Date(iso))
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`
}
