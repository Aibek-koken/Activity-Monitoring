import { AlertCircle, Info, Link2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { activityStatusLabels, statusClassName } from '../lib/activity-format'
import type { ActivityStatus } from '../types/activity'

export function ActivityLabel({
  number,
  name,
  project,
}: {
  number: string
  name: string
  project?: string | null
}) {
  return (
    <span className="activity-label">
      <strong>
        <span className="activity-label__number">{number}</span>
        <span aria-hidden="true"> · </span>
        <span className="activity-label__name">{name}</span>
      </strong>
      {project ? <small>{project}</small> : null}
    </span>
  )
}

export function StatusBadge({ status }: { status: ActivityStatus }) {
  return <span className={statusClassName(status)}>{activityStatusLabels[status]}</span>
}

export function NoDataPanel({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="no-data-panel">
      <span aria-hidden="true" className="no-data-panel__icon"><Info size={20} /></span>
      <div>
        <h2>{title}</h2>
        {children}
      </div>
      {action && <div className="no-data-panel__action">{action}</div>}
    </section>
  )
}

export interface NotReportedItem {
  label: string
  reason: string
}

export function NotReportedRow({ items }: { items: NotReportedItem[] }) {
  if (items.length === 0) return null
  return (
    <section aria-label="Not reported yet" className="not-reported-row">
      <AlertCircle aria-hidden="true" size={16} />
      <strong>Not reported yet</strong>
      <ul>
        {items.map((item) => (
          <li key={item.label}>
            <span>{item.label}</span> — {item.reason}
          </li>
        ))}
      </ul>
    </section>
  )
}

export interface SummaryMetric {
  label: string
  value: ReactNode
  note?: string
}

export function SummaryStrip({
  headline,
  metrics,
  note,
  link,
  tone = 'neutral',
  id,
}: {
  headline: ReactNode
  metrics: SummaryMetric[]
  note?: ReactNode
  link?: { label: string; to: string }
  tone?: 'neutral' | 'warning' | 'success'
  id?: string
}) {
  return (
    <section className={`summary-strip summary-strip--${tone}`} id={id} aria-label="Summary">
      <div className="summary-strip__headline">
        <p>{headline}</p>
        {note && <small>{note}</small>}
      </div>
      <dl className="summary-strip__metrics">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{metric.value}</dd>
          </div>
        ))}
      </dl>
      {link && (
        <Link className="summary-strip__link" to={link.to}>
          <Link2 aria-hidden="true" size={15} /> {link.label}
        </Link>
      )}
    </section>
  )
}
