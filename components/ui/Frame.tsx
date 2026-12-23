/** A hairline across the whole window, with a rivet where it meets each rail of the frame. */
export function Divider() {
  return (
    <div className="divider" aria-hidden="true">
      <span className="rivet" />
      <span className="rivet" />
    </div>
  )
}

const COLS = 25
const ROWS = 5

/** 1 around the middle of the grid, falling to 0 at its edge. */
const fade = (col: number, row: number) => {
  const distance = Math.hypot((col - (COLS - 1) / 2) / (COLS / 2), (row - (ROWS - 1) / 2) / (ROWS / 2))
  return Math.min(1, Math.max(0, (1 - distance) / 0.5))
}

/** The fine grid behind a row of clear glass. Plain DOM, because that is what the glass can bend. */
export function GlassGrid() {
  return (
    <div className="glass-grid" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${COLS}, 40px)` }}>
      {Array.from({ length: COLS * ROWS }, (_, i) => (
        <span key={i} style={{ opacity: fade(i % COLS, Math.floor(i / COLS)) }}><i /><i /></span>
      ))}
    </div>
  )
}
