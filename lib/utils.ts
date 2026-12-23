const BASE_PATH = process.env.NODE_ENV === 'production' ? '/Shanghai-Gaokao' : ''

/** Prefix a public asset path with the GitHub Pages base path in production. */
export function assetPath(path: string): string {
  return `${BASE_PATH}${path.startsWith('/') ? path : `/${path}`}`
}
