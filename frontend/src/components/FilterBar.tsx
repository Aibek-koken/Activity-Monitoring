import type { ReactNode } from 'react'
import { Search } from 'lucide-react'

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

export function FilterSearch({
  id,
  value,
  onChange,
  placeholder = 'Search',
}: {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <span className="filter-search">
      <Search aria-hidden="true" size={17} />
      <input
        id={id}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={value}
      />
    </span>
  )
}
