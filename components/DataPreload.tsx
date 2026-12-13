/// <reference types="react-dom/canary" />
import { preload } from 'react-dom'
import { assetPath } from '../lib/utils'

/**
 * Server component: puts <link rel="preload"> for the admission data in the page <head>, so the
 * browser fetches it alongside the JavaScript instead of after it has run; lib/data.ts then
 * reuses the response. details.json is left to load after start-up: on slow connections
 * preloading it too competes with the JavaScript and delays the first result.
 */
export default function DataPreload() {
  preload(assetPath('/data.min.json'), { as: 'fetch', crossOrigin: 'anonymous' })
  return null
}
