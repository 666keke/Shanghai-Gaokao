/**
 * The site's mark: a graduation cap resting on three columns, a school gate that is also a chart,
 * with your column in blue. Same drawing as scripts/build-icons.mjs, which makes the app icons.
 */
export default function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="68 82 376 348" className={className} aria-hidden="true" strokeLinejoin="round" strokeWidth="20">
      <path d="M256 106 430 193 256 280 82 193Z" fill="#fff" stroke="#fff" />
      <path d="M140 274 184 296V404H140ZM372 274 328 296V404H372Z" fill="#fff" stroke="#fff" />
      <path d="M234 321 256 332 278 321V404H234Z" fill="#5b8cff" stroke="#5b8cff" />
    </svg>
  )
}
