import type { ReactNode } from 'react'

export function FilterBar({
  label,
  children,
  actions,
  id,
}: {
  label: string
  children: ReactNode
  actions?: ReactNode
  id?: string
}) {
  return (
    <section aria-label={label} className="filter-bar" id={id}>
      <div className="filter-bar__grid">{children}</div>
      {actions && <div className="filter-bar__actions">{actions}</div>}
    </section>
  )
}

export function FilterField({
  label,
  htmlFor,
  children,
  className = '',
}: {
  label: string
  htmlFor?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`filter-field ${className}`.trim()} htmlFor={htmlFor}>
      <span>{label}</span>
      {children}
    </label>
  )
}
