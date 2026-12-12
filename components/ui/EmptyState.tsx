import type { ReactNode } from 'react'

export default function EmptyState({ icon, children, action }: { icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon">{icon}</span>
      <div className="max-w-sm">{children}</div>
      {action}
    </div>
  )
}
