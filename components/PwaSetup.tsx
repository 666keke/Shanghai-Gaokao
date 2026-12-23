'use client'

import { useEffect } from 'react'
import { assetPath } from '../lib/utils'

/** Registers the service worker on the built site, once the page itself has loaded. */
export default function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const register = () => { navigator.serviceWorker.register(assetPath('/sw.js'), { scope: assetPath('/') }).catch(() => { /* the site works without it */ }) }
    if (document.readyState === 'complete') { register(); return }
    window.addEventListener('load', register, { once: true })
    return () => window.removeEventListener('load', register)
  }, [])
  return null
}
