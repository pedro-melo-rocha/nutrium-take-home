import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useDecision } from '../../api/appointments'
import { ApiError } from '../../lib/api'
import {
  formatDate,
  formatDuration,
  formatPrice,
  formatTime,
} from '../../lib/format'
import type { AppointmentRequest } from '../../lib/types'
import { findConflict } from '../../lib/overlap'
import {
  Calendar,
  CalendarClock,
  Check,
  Clock,
  X,
  Euro,
  MapPin,
} from 'lucide-react'
import { Spinner } from '../Spinner'

interface Props {
  request: AppointmentRequest
  nutritionistId: string
  acceptedAppointments?: AppointmentRequest[]
  onViewConflict?: () => void
  onClose: () => void
}

const EMPTY_APPOINTMENTS: AppointmentRequest[] = []

export function AnswerModal({
  request,
  nutritionistId,
  acceptedAppointments = EMPTY_APPOINTMENTS,
  onViewConflict,
  onClose,
}: Props) {
  const { t } = useTranslation()
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const decision = useDecision(nutritionistId)
  const { guest_name, guest_email, starts_at, service } = request

  const conflict = findConflict(request, acceptedAppointments)

  // Open as a native modal: focus trap, Escape handling, and the top-layer
  // backdrop come for free. Lock body scroll while it's open.
  useEffect(() => {
    dialogRef.current?.showModal()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  function submit(outcome: 'accept' | 'reject') {
    decision.mutate(
      { requestId: request.id, decision: outcome },
      {
        onSuccess: () => {
          toast.success(
            outcome === 'accept'
              ? t('queue.acceptSuccess')
              : t('queue.rejectSuccess'),
          )
          onClose()
        },
      },
    )
  }

  const pending = decision.isPending
  const error = decision.isError
    ? decision.error instanceof ApiError
      ? decision.error.message
      : t('queue.updateError')
    : null

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={onClose}
      className="fixed inset-0 z-50 m-0 h-full max-h-full w-full max-w-full items-end justify-center bg-slate-900/50 p-0 backdrop:bg-transparent open:flex sm:items-center sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-2xl bg-white shadow-lg sm:rounded-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-slate-800">
              {t('request.answerTitle')}
            </h2>
            <p className="text-sm text-slate-500">{guest_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="grid size-8 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="size-5" />
          </button>
        </header>

        <dl className="flex flex-col gap-3 p-5 text-sm">
          <Row label={t('request.email')}>{guest_email}</Row>
          <Row
            label={t('request.when')}
            icon={<Calendar className="size-4 text-brand-500" />}
          >
            {formatDate(starts_at)}
          </Row>
          <Row icon={<Clock className="size-4 text-brand-500" />}>
            {formatTime(starts_at)}
            {service && (
              <span className="text-slate-400">
                {' · '}
                {formatDuration(service.duration_minutes)}
              </span>
            )}
          </Row>
          {service && (
            <>
              <Row label={t('request.service')}>{service.name}</Row>
              <Row icon={<MapPin className="size-4 text-brand-500" />}>
                {service.location}
              </Row>
              <Row icon={<Euro className="size-4 text-brand-500" />}>
                {formatPrice(service.price_cents)}
              </Row>
            </>
          )}
        </dl>

        {conflict && (
          <div className="mx-5 mb-2 flex gap-2.5 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-700">
            <CalendarClock className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-medium">{t('request.conflictTitle')}</p>
              <p className="mt-0.5 text-amber-600">
                {conflict.guest_name}
                {' · '}
                {formatTime(conflict.starts_at)}–{formatTime(conflict.ends_at)}
                {conflict.service && ` · ${conflict.service.name}`}
              </p>
              {onViewConflict && (
                <button
                  type="button"
                  onClick={onViewConflict}
                  className="mt-1 font-medium text-amber-700 underline-offset-2 transition hover:underline"
                >
                  {t('request.viewAppointment')}
                </button>
              )}
            </div>
          </div>
        )}

        {error && (
          <p className="mx-5 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex gap-2 border-t border-slate-100 p-5">
          <button
            type="button"
            disabled={pending || !!conflict}
            aria-disabled={pending || !!conflict}
            title={conflict ? t('request.acceptDisabledHint') : undefined}
            onClick={() => submit('accept')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
              conflict
                ? 'bg-slate-100 text-slate-400'
                : 'bg-brand-500 text-white hover:bg-brand-600'
            }`}
          >
            {pending ? (
              <Spinner className="size-4" />
            ) : (
              <Check className="size-4" />
            )}
            {t('request.accept')}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => submit('reject')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
              conflict
                ? 'bg-brand-500 text-white hover:bg-brand-600'
                : 'border border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <X className="size-4" />
            {t('request.reject')}
          </button>
        </div>
      </div>
    </dialog>
  )
}

function Row({
  label,
  icon,
  children,
}: {
  label?: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex items-center gap-2 text-slate-600">
      {icon && <span className="shrink-0">{icon}</span>}
      {label && <span className="text-slate-400">{label}:</span>}
      <span>{children}</span>
    </div>
  )
}
