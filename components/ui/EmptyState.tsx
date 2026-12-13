import type { ReactNode } from 'react'

/**
 * The one placeholder used wherever a page is waiting for input or has nothing to show:
 * icon tile, a short title, one supporting sentence and up to two actions.
 */
export default function EmptyState({ icon, title, children, actions }: { icon: ReactNode; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">{icon}</span>
      <div className="empty-copy">
        <p className="empty-title">{title}</p>
        {children && <p className="empty-text">{children}</p>}
      </div>
      {actions && <div className="empty-actions">{actions}</div>}
    </div>
  )
}
