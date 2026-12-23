'use client'

import { useEffect, useRef, useState } from 'react'
import Button, { type ButtonProps } from './ui/Button'
import Sheet, { SheetHead, SheetTitle } from './ui/Sheet'
import { Download, Share2 } from 'lucide-react'
import { useCopy } from '../contexts/LanguageContext'
import type { CardSpec, ThemeKey } from '../lib/shareCard'

export type { CardSpec }
type Renderer = typeof import('../lib/shareCard')
const THEME_KEY = 'gaokao_card_theme'

/** 分享: a preview of the card, its themes, and saving or sharing it. The renderer loads on first use. */
export default function ShareCardButton({
  build,
  disabled,
  size,
  label,
  iconOnPhones = false,
}: {
  build: () => CardSpec
  disabled?: boolean
  size?: ButtonProps['size']
  label?: string
  /** Just the icon on phones, for page headers. */
  iconOnPhones?: boolean
}) {
  const { zh, c } = useCopy()
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<ThemeKey>('paper')
  const [card, setCard] = useState<Renderer | null>(null)
  const [failed, setFailed] = useState(false)
  const [image, setImage] = useState<{ url: string; blob: Blob; name: string } | null>(null)
  const [canShare, setCanShare] = useState(false)
  const current = useRef<string | null>(null)

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function')
    try {
      const saved = localStorage.getItem(THEME_KEY)
      if (saved === 'paper' || saved === 'sky' || saved === 'ink') setTheme(saved)
    } catch {
      /* storage unavailable */
    }
  }, [])

  // Render on open and whenever the theme changes; keep the old image until the new one is ready.
  useEffect(() => {
    if (!open) return
    let alive = true
    const spec = build()
    setFailed(false)
    void (async () => {
      try {
        const renderer = await import('../lib/shareCard')
        if (!alive) return
        setCard(renderer)
        const canvas = await renderer.renderCard(spec, theme)
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
        if (!alive) return
        if (!blob) throw new Error('no image')
        const url = URL.createObjectURL(blob)
        if (current.current) URL.revokeObjectURL(current.current)
        current.current = url
        setImage({ url, blob, name: spec.fileName })
      } catch {
        if (alive) setFailed(true)
      }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, theme])

  useEffect(() => () => { if (current.current) URL.revokeObjectURL(current.current) }, [])

  const pickTheme = (key: ThemeKey) => {
    setTheme(key)
    try { localStorage.setItem(THEME_KEY, key) } catch { /* ignore */ }
  }

  const share = async () => {
    if (!image) return
    try {
      const file = new File([image.blob], image.name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
    } catch {
      /* cancelled */
    }
  }

  return (
    <>
      <Button size={size} disabled={disabled} icon={<Share2 />} aria-label={label ?? c('分享卡片', 'Share card')} onPointerEnter={() => void import('../lib/shareCard')} onClick={() => setOpen(true)} className={iconOnPhones ? 'max-sm:w-11 max-sm:gap-0! max-sm:px-0!' : ''}>
        <span className={iconOnPhones ? 'max-sm:hidden' : undefined}>{label ?? c('分享卡片', 'Share card')}</span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
          <SheetHead><SheetTitle>{c('分享卡片', 'Share card')}</SheetTitle></SheetHead>
          <div className="sheet-body">
            <div className="card-stage">
              {image ? <img className="card-preview" src={image.url} alt={c('分享卡片预览', 'Share card preview')} /> : <div className="card-preview skeleton" />}
            </div>
            <div className="theme-picker" role="radiogroup" aria-label={c('卡片主题', 'Card theme')}>
              {card && (Object.keys(card.THEMES) as ThemeKey[]).map((key) => (
                <button key={key} type="button" role="radio" aria-checked={theme === key} className="theme-swatch" onClick={() => pickTheme(key)}>
                  <span style={{ background: card.THEMES[key].swatch }} />
                  {zh ? card.THEMES[key].zh : card.THEMES[key].en}
                </button>
              ))}
            </div>
            <p className="hint mt-2 text-center" role={failed ? 'alert' : undefined}>{failed ? c('图片生成失败，请关闭后重试。', 'Could not make the image. Close this and try again.') : c('3:4 竖版，适合发小红书', '3:4 portrait, made for Xiaohongshu')}</p>
          </div>
          <div className="sheet-foot">
            {canShare ? <button type="button" className="btn-ghost" onClick={share} disabled={!image}><Share2 className="h-4 w-4" />{c('分享', 'Share')}</button> : <span />}
            <Button asChild variant="primary" icon={<Download />}>
              <a href={image?.url} download={image?.name} aria-disabled={!image}>{c('保存图片', 'Save image')}</a>
            </Button>
          </div>
      </Sheet>
    </>
  )
}
