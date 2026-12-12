import type { ReactNode } from 'react'

/** Shared page title: icon tile, title, one-line subtitle, optional trailing actions. */
export default function PageHeader({ icon, title, subtitle, actions }: { icon: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <span className="page-icon" aria-hidden="true">{icon}</span>
      <div className="min-w-0 flex-1">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}
