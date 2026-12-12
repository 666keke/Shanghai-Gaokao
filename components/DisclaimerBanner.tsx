'use client'

import { AlertTriangle, Check } from 'lucide-react'
import { useDisclaimer } from '../contexts/DisclaimerContext'
import { useLanguage } from '../contexts/LanguageContext'

export default function DisclaimerBanner({ className = '' }: { className?: string }) {
  const { hasAgreed, isLoading, setAgreed } = useDisclaimer()
  const { t } = useLanguage()
  if (isLoading || hasAgreed) return null

  return (
    <div className={`notice ${className}`} role="region" aria-label={t('disclaimer.title')}>
      <AlertTriangle className="h-4 w-4" />
      <div className="flex-1">
        <strong>{t('disclaimer.title')}</strong>
        <p>{t('disclaimer.content')}</p>
        <button type="button" onClick={setAgreed} className="btn btn-primary btn-sm mt-3">
          <Check className="h-4 w-4" />
          {t('disclaimer.agree')}
        </button>
      </div>
    </div>
  )
}
