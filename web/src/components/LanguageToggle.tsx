import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES, type Language } from '../i18n'

interface Props {
  tone?: 'onLight' | 'onDark'
}

export function LanguageToggle({ tone = 'onLight' }: Props) {
  const { i18n, t } = useTranslation()
  const current = (i18n.resolvedLanguage ?? 'en') as Language

  const onDark = tone === 'onDark'
  const base = onDark
    ? 'border-white/30 text-white/80'
    : 'border-slate-200 text-slate-400'
  const activeCls = onDark ? 'bg-white/20 text-white' : 'bg-brand-500 text-white'
  const focusCls = onDark ? 'focus-visible:outline-white' : ''

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={`inline-flex overflow-hidden rounded-md border text-xs font-semibold ${base}`}
    >
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => i18n.changeLanguage(lng)}
          aria-pressed={current === lng}
          className={`px-2.5 py-1 transition ${focusCls} ${
            current === lng ? activeCls : 'hover:opacity-100'
          }`}
        >
          {t(`language.${lng}`)}
        </button>
      ))}
    </div>
  )
}
