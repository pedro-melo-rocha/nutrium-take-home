import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { useNutritionistSearch, type SearchParams } from '../api/nutritionists'
import { LanguageToggle } from '../components/LanguageToggle'
import { Logo } from '../components/Logo'
import { Spinner } from '../components/Spinner'
import { ArrowRightIcon } from '../components/icons'
import { NutritionistCard } from '../components/search/NutritionistCard'
import { Pagination } from '../components/search/Pagination'
import { SearchBar } from '../components/search/SearchBar'
import { ScheduleModal } from '../components/search/ScheduleModal'
import { useGeolocation } from '../lib/useGeolocation'
import type { NutritionistCard as Nutritionist } from '../lib/types'

const PER_PAGE = 5

export default function SearchPage() {
  const { t } = useTranslation()
  const [sp, setSp] = useSearchParams()
  const geo = useGeolocation()
  const [selected, setSelected] = useState<Nutritionist | null>(null)

  const q = sp.get('q') ?? ''
  const location = sp.get('location') ?? ''
  const page = Math.max(1, Number(sp.get('page') ?? '1'))

  const params: SearchParams = geo.coords
    ? { q, page, per_page: PER_PAGE, lat: geo.coords.lat, lng: geo.coords.lng }
    : { q, location, page, per_page: PER_PAGE }

  const { data, isLoading, isError, isFetching, refetch } =
    useNutritionistSearch(params)

  function updateParams(next: Record<string, string>) {
    const merged = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(next)) {
      if (v) merged.set(k, v)
      else merged.delete(k)
    }
    setSp(merged)
  }

  function handleSearch(qv: string, locv: string) {
    geo.clear()
    setSp(
      new URLSearchParams({
        ...(qv && { q: qv }),
        ...(locv && { location: locv }),
      }),
    )
  }

  function handleUseLocation() {
    geo.request()
    updateParams({ page: '' })
  }

  function handleClearLocation() {
    geo.clear()
  }

  return (
    <div className="min-h-screen">
      <header className="bg-linear-to-r from-brand-700 to-brand-500">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <div className="mb-4 flex items-center justify-between text-white">
            <Logo className="text-white" />
            <div className="flex items-center gap-3">
              <Link
                to="/professional"
                className="hidden items-center gap-1.5 rounded text-sm font-medium text-white/90 transition hover:text-white focus-visible:outline-white sm:inline-flex"
              >
                {t('header.professionalLink')}
                <ArrowRightIcon className="size-4" />
              </Link>
              <LanguageToggle tone="onDark" />
            </div>
          </div>
          <SearchBar
            key={`${q}|${location}|${geo.coords ? 'geo' : 'loc'}`}
            initialQuery={q}
            initialLocation={location}
            geoActive={!!geo.coords}
            geoLoading={geo.loading}
            onSearch={handleSearch}
            onUseLocation={handleUseLocation}
            onClearLocation={handleClearLocation}
          />
          {geo.error && (
            <p role="alert" className="mt-2 text-sm text-white/90">
              {geo.error}
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <ResultsHeader
          loading={isLoading}
          fetching={isFetching}
          total={data?.pagination.total_count}
          location={data?.location ?? null}
          requested={location}
          sortedBy={data?.sorted_by}
        />

        {isLoading ? (
          <SkeletonList />
        ) : isError ? (
          <EmptyState
            title={t('search.errorTitle')}
            body={t('search.errorBody')}
            action={
              <button
                type="button"
                onClick={() => refetch()}
                className="rounded-lg border border-brand-500 px-4 py-2 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
              >
                {t('search.retry')}
              </button>
            }
          />
        ) : data && data.results.length > 0 ? (
          <>
            <div className="flex flex-col gap-4">
              {data.results.map((n) => (
                <NutritionistCard
                  key={n.id}
                  nutritionist={n}
                  onSchedule={setSelected}
                />
              ))}
            </div>
            <div className="mt-8">
              <Pagination
                page={data.pagination.page}
                totalPages={data.pagination.total_pages}
                onChange={(p) => updateParams({ page: String(p) })}
              />
            </div>
          </>
        ) : (
          <EmptyState
            title={t('search.emptyTitle')}
            body={t('search.emptyBody')}
          />
        )}
      </main>

      {selected && (
        <ScheduleModal
          nutritionist={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

function ResultsHeader({
  loading,
  fetching,
  total,
  location,
  requested,
  sortedBy,
}: {
  loading: boolean
  fetching: boolean
  total?: number
  location: string | null
  requested: string
  sortedBy?: 'name' | 'distance'
}) {
  const { t } = useTranslation()
  const count = total ?? 0
  const typed = requested.trim()
  const fellBack =
    !loading &&
    sortedBy !== 'distance' &&
    !!location &&
    typed.length > 0 &&
    typed.toLowerCase() !== location.toLowerCase()

  function label() {
    if (loading) return t('results.searching')
    if (sortedBy === 'distance') return t('results.foundNearest', { count })
    if (location) return t('results.foundIn', { count, location })
    return t('results.found', { count })
  }

  return (
    <div role="status" aria-busy={fetching} className="mb-4 flex items-start gap-2">
      <div className="min-w-0">
        {fellBack ? (
          <>
            <h1 className="text-sm font-medium text-slate-700">
              {t('results.fallbackNotice', { query: typed })}
            </h1>
            <p className="text-sm text-slate-500">
              {t('results.fallbackShowing', { count, location })}
            </p>
          </>
        ) : (
          <h1 className="text-sm text-slate-500">{label()}</h1>
        )}
      </div>
      {fetching && !loading && (
        <Spinner className="mt-0.5 size-4 shrink-0 text-brand-500" />
      )}
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: PER_PAGE }).map((_, i) => (
        <div
          key={i}
          className="flex animate-pulse gap-4 rounded-2xl border border-slate-200 bg-white p-5 motion-reduce:animate-none"
        >
          <div className="size-16 shrink-0 rounded-full bg-slate-200" />
          <div className="flex-1 space-y-3 py-1">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-3 w-28 rounded bg-slate-200" />
            <div className="h-8 w-full rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
      <p className="text-base font-medium text-slate-700">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
