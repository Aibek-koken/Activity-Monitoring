import { ChevronRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'

export interface BreadcrumbItem {
  label: string
  to?: string
}

export interface SectionNavItem {
  label: string
  to: string
  end?: boolean
}

interface PageTemplateProps {
  title: string
  description?: ReactNode
  breadcrumb?: BreadcrumbItem[]
  backTo?: string
  backLabel?: string
  actions?: ReactNode
  sectionNav?: SectionNavItem[]
  sectionLabel?: string
  summary?: ReactNode
  headingExtra?: ReactNode
  children: ReactNode
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (items.length === 0) return null
  return (
    <nav aria-label="Breadcrumb" className="page-breadcrumbs">
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`}>
              {item.to && !isLast ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{item.label}</span>
              )}
              {!isLast && <span aria-hidden="true" className="page-breadcrumbs__slash">/</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link className="page-back" to={to}>
      <span aria-hidden="true">←</span> Back to {label}
    </Link>
  )
}

export function SectionNav({ items, label = 'Sections' }: { items: SectionNavItem[]; label?: string }) {
  const location = useLocation()
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest', inline: 'center' })
    }
  }, [location.pathname])

  return (
    <nav aria-label={label} className="section-nav" ref={navRef}>
      {items.map((item) => {
        const itemPath = item.to.split(/[?#]/)[0]
        const active = item.end
          ? location.pathname === itemPath
          : location.pathname === itemPath || location.pathname.startsWith(`${itemPath}/`)
        return (
          <Link aria-current={active ? 'page' : undefined} className="section-nav__item" key={item.to} to={item.to}>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function PageTemplate({
  title,
  description,
  breadcrumb,
  backTo,
  backLabel,
  actions,
  sectionNav,
  sectionLabel,
  summary,
  headingExtra,
  children,
}: PageTemplateProps) {
  return (
    <div className="workspace-content page-template">
      {(breadcrumb?.length || backTo) && (
        <div className="page-wayfinding">
          {breadcrumb?.length ? <Breadcrumbs items={breadcrumb} /> : null}
          {backTo && backLabel ? <BackLink label={backLabel} to={backTo} /> : null}
        </div>
      )}
      <header className="page-header">
        <div className="page-header__copy">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
          {headingExtra}
        </div>
        {actions && <div className="page-header__actions">{actions}</div>}
      </header>
      {summary}
      {sectionNav && sectionNav.length > 0 && (
        <SectionNav items={sectionNav} label={sectionLabel} />
      )}
      {children}
    </div>
  )
}

export function SectionHeading({
  title,
  description,
  actions,
  id,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  id?: string
}) {
  return (
    <div className="section-heading-v2">
      <div>
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="section-heading-v2__actions">{actions}</div>}
    </div>
  )
}

export function PrimaryAction({ children, to }: { children: ReactNode; to: string }) {
  return (
    <Link className="button button--primary" data-primary-action="true" to={to}>
      {children}
      <ChevronRight aria-hidden="true" size={17} />
    </Link>
  )
}
