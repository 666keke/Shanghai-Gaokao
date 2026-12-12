'use client'

import { Globe } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'

export default function LanguageSelector() {
  const { language, setLanguage } = useLanguage()
  const next = language === 'zh' ? 'en' : 'zh'
  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      className="btn btn-ghost px-3"
      aria-label={language === 'zh' ? 'Switch to English' : '切换到中文'}
      lang={next === 'en' ? 'en' : 'zh-CN'}
    >
      <Globe className="h-4 w-4" />
      <span>{language === 'zh' ? 'EN' : '中文'}</span>
    </button>
  )
}
