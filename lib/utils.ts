const BASE_PATH = process.env.NODE_ENV === 'production' ? '/Shanghai-Gaokao' : ''

/** Prefix a public asset path with the GitHub Pages base path in production. */
export function assetPath(path: string): string {
  return `${BASE_PATH}${path.startsWith('/') ? path : `/${path}`}`
}

/**
 * Radix dialogs close on any press outside them. Toasts float above sheets (their Undo should
 * work there), so presses inside the toast area must not count as "outside".
 */
export function keepToasts(event: CustomEvent<{ originalEvent: Event }>) {
  const target = event.detail?.originalEvent?.target as Element | null
  if (target?.closest?.('.toast-region')) event.preventDefault()
}
