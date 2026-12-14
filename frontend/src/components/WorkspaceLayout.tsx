import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  CircleHelp,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { roleLabels } from '../lib/roles'
import type { Role } from '../types/auth'
import { BrandMark } from './BrandMark'
import { TranslatorNotificationCenter } from './TranslatorNotificationCenter'

export interface WorkspaceNavItem {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  indicator?: string | number | null
  indicatorTone?: 'neutral' | 'positive' | 'warning'
  indicatorLabel?: string
}

interface WorkspaceLayoutProps {
  role: Role
  /** Kept for the contextual help topic; it is never rendered as a page title. */
  title?: string
  navItems?: WorkspaceNavItem[]
  backTo?: string
  backLabel?: string
  children: ReactNode
}

const helpByRole: Record<Role, { heading: string; items: string[] }> = {
  TRANSLATOR: {
    heading: 'Translator guide',
    items: [
      'Activities lists your work. New assignments appear first and lose their green marker after you open them.',
      'Overview shows the status and next step. Daily record is where you enter pages and time worked.',
      'Weekly estimate holds the remaining-page history. In Versions, enter this week’s estimate, choose a PDF or DOCX, then send both for checking.',
      'After finishing the whole activity, submit the final file in Versions. Correction notices lead to the returned version and editor feedback.',
    ],
  },
  CHIEF_EDITOR: {
    heading: 'Chief Editor guide',
    items: [
      'Review queue lists open versions across your projects, newest first. Green means you have not opened that version; red means its checking time is nearly over.',
      'Workload compares the known queue hours with the weekly time you can review.',
      'Projects shows your responsible and assisting roles. A marker on a project means at least one review inside needs attention.',
      'Each project has at most one responsible Chief Editor and may have supporting editors. Your own number of projects has no fixed cap; workload shows open reviews and estimated hours.',
      'Open a version to read the document, save marks, set checking time and record one decision.',
    ],
  },
  PROJECT_MANAGER: {
    heading: 'Project Manager guide',
    items: [
      'The command center leads with activities that need attention and their evidence.',
      'Projects holds each project’s activities. Open a project team dialog to manage editors and translators without leaving the page.',
      'Activity monitoring opens one activity page with progress, estimate history and assignment.',
      'Staffing compares translators by assignment load before you replace a responsible translator.',
    ],
  },
}

const helpByPage: Record<string, string[]> = {
  'Assigned activities': [
    'Search by activity number or name, then filter by status and assignment role.',
    'Open a row to see the next action for that activity.',
  ],
  'Activity overview': [
    'This page shows the activity status, progress and your next permitted action.',
    'Use the tabs above: Daily record for pages and time, Weekly estimate for remaining-page history, Versions to send files or read correction feedback.',
  ],
  'Daily record': [
    'Record pages and time for today or a past date.',
    'Changing an existing record requires a one-time Project Manager approval.',
  ],
  'Weekly estimate': [
    'Enter the pages that remain for the current week.',
    'The estimate history shows one point per week; a missing week is a gap, not zero.',
  ],
  Versions: [
    'For a weekly version, enter remaining pages, choose a PDF or DOCX up to 10 MiB, then send. The estimate and file save together.',
    'Weekly and final versions stay distinct. Finish the activity before sending a final version.',
    'Corrections show the editor’s feedback and pages to redo before you upload a corrected file.',
  ],
  'Review queue': [
    'The queue shows every open version across your projects, newest first.',
    'The summary strip compares known checking hours with your saved weekly availability.',
  ],
  Workload: [
    'Set the hours you can review this week.',
    'Unscored versions are listed separately and never counted as zero hours.',
  ],
  'My projects': [
    'Select a project to filter the review queue.',
    'The role label shows whether you are responsible or assisting.',
  ],
  'Manager command center': [
    'Flagged activities appear first with the evidence that triggered the flag.',
    'Open the activity page to inspect progress, estimates or staffing.',
  ],
  'Activity monitoring': [
    'Use the project, status and search controls to narrow the activity list.',
    'Open an activity to see progress, estimate history and assignment.',
  ],
  'Project details': [
    'Each project has Activities and New activity pages. Project team opens as a dialog over the current page.',
    'Edit the project name from the Activities page header.',
  ],
  Staffing: [
    'Select an activity, review translator assignment load, then replace the responsible translator.',
    'Assignment load is based on open activities in your projects, not calendar availability.',
  ],
  'Edit requests': [
    'Read the translator’s reason before approving or declining a change to a past daily record.',
    'Approval allows one edit to that record.',
  ],
}

function useIsCompactViewport() {
  const [isCompact, setIsCompact] = useState(() => (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(max-width: 1023px)').matches
  ))
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(max-width: 1023px)')
    const update = () => setIsCompact(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return isCompact
}

export function WorkspaceLayout({ role, title, navItems = [], children }: WorkspaceLayoutProps) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const isCompact = useIsCompactViewport()
  const hasSidebar = role === 'PROJECT_MANAGER'
  const [rail, setRail] = useState(() => localStorage.getItem('easylang:sidebar-rail') === 'true')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const helpTrigger = useRef<HTMLButtonElement>(null)
  const helpClose = useRef<HTMLButtonElement>(null)
  const accountWrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isCompact) setMobileOpen(false)
  }, [isCompact])

  useEffect(() => {
    if (!mobileOpen) return
    const sidebar = sidebarRef.current
    const firstLink = sidebar?.querySelector<HTMLElement>('a, button')
    firstLink?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !sidebar) return
      const focusable = Array.from(sidebar.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )).filter((element) => element.offsetParent !== null)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  useEffect(() => {
    if (!mobileOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [mobileOpen])

  useEffect(() => {
    setMobileOpen(false)
    setAccountOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!helpOpen) return
    helpClose.current?.focus()
    const trigger = helpTrigger.current
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setHelpOpen(false) }
    window.addEventListener('keydown', onEscape)
    return () => { window.removeEventListener('keydown', onEscape); trigger?.focus() }
  }, [helpOpen])

  useEffect(() => {
    if (!accountOpen) return
    const closeOnOutside = (event: PointerEvent) => {
      if (!accountWrap.current?.contains(event.target as Node)) setAccountOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setAccountOpen(false) }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('pointerdown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [accountOpen])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setIsLoggingOut(false)
    }
  }

  const toggleNavigation = () => {
    if (isCompact) {
      setMobileOpen((open) => {
        const next = !open
        if (!next) window.setTimeout(() => toggleRef.current?.focus(), 0)
        return next
      })
      return
    }
    const next = !rail
    localStorage.setItem('easylang:sidebar-rail', String(next))
    setRail(next)
  }

  const helpItems = (title ? helpByPage[title] : undefined) ?? helpByRole[role].items
  const shellClasses = [
    'app-shell',
    `app-shell--${role.toLowerCase().replaceAll('_', '-')}`,
    hasSidebar ? 'app-shell--with-sidebar' : 'app-shell--topnav-only',
    hasSidebar && rail && !isCompact ? 'app-shell--rail' : '',
    hasSidebar && mobileOpen ? 'app-shell--mobile-open' : '',
    isCompact ? 'app-shell--compact' : '',
  ].filter(Boolean).join(' ')
  const expanded = hasSidebar && (isCompact ? mobileOpen : !rail)
  const toggleLabel = isCompact
    ? (mobileOpen ? 'Close navigation' : 'Open navigation')
    : (rail ? 'Expand navigation' : 'Collapse navigation')

  return (
    <div className={shellClasses}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="app-topbar">
        <div className="app-topbar__leading">
          {hasSidebar && (
            <button
              aria-controls="workspace-navigation"
              aria-expanded={expanded}
              aria-label={toggleLabel}
              className="app-topbar__toggle"
              onClick={toggleNavigation}
              ref={toggleRef}
              title={toggleLabel}
              type="button"
            >
              {isCompact
                ? (mobileOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />)
                : (rail ? <PanelLeftOpen aria-hidden="true" size={20} /> : <PanelLeftClose aria-hidden="true" size={20} />)}
            </button>
          )}
          {(!hasSidebar || (isCompact && !mobileOpen)) && (
            <Link aria-label="EasyLang home" className="app-topbar__brand" to={role === 'TRANSLATOR' ? '/translator' : role === 'CHIEF_EDITOR' ? '/chief-editor' : '/project-manager'}>
              <BrandMark compact />
            </Link>
          )}
        </div>
        <div className="app-topbar__actions">
          <button className="app-topbar__tool" ref={helpTrigger} type="button" onClick={() => setHelpOpen(true)}>
            <CircleHelp size={18} aria-hidden="true" /><span>Help</span>
          </button>
          {(role === 'TRANSLATOR' || role === 'PROJECT_MANAGER' || role === 'CHIEF_EDITOR') && <TranslatorNotificationCenter />}
          <div className="app-account-wrap" ref={accountWrap}>
            <button
              aria-expanded={accountOpen}
              aria-label={`Profile: ${user?.fullName ?? roleLabels[role]}`}
              className="app-account"
              onClick={() => setAccountOpen((open) => !open)}
              type="button"
            >
              <span aria-hidden="true" className="app-account__avatar">{user?.initials}</span>
              <span className="app-account__text"><strong>{user?.fullName}</strong><small>{roleLabels[role]}</small></span>
              <ChevronDown aria-hidden="true" size={15} />
            </button>
            {accountOpen && (
              <div className="app-account-popover" role="status">
                <strong>{user?.fullName}</strong>
                <span>{roleLabels[role]}</span>
                <small>{user?.email}</small>
              </div>
            )}
          </div>
          <button aria-busy={isLoggingOut} aria-label="Sign out" className="app-topbar__tool" disabled={isLoggingOut} type="button" onClick={() => void handleLogout()}>
            <LogOut aria-hidden="true" size={17} /><span>{isLoggingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        </div>
      </header>

      {hasSidebar && (
        <>
          {isCompact && mobileOpen && <div aria-hidden="true" className="app-scrim" onClick={() => { setMobileOpen(false); toggleRef.current?.focus() }} />}
          <aside
            className={`app-sidebar${rail && !isCompact ? ' app-sidebar--rail' : ''}`}
            id="workspace-navigation"
            ref={sidebarRef}
          >
            <div className="app-sidebar__brand">
              <BrandMark compact={rail && !isCompact} />
            </div>
            <p className="app-sidebar__role">{roleLabels[role]}</p>
            <nav aria-label={`${roleLabels[role]} navigation`} className="app-sidebar__nav">
              {navItems.map((item) => {
                const itemPath = item.to.split(/[?#]/)[0]
                const isActive = location.pathname === itemPath
                  || (!item.end && location.pathname.startsWith(`${itemPath}/`))
                return (
                  <Link
                    aria-current={isActive ? 'page' : undefined}
                    className="app-sidebar__link"
                    data-tooltip={item.label}
                    key={item.to}
                    onClick={() => { if (isCompact) setMobileOpen(false) }}
                    title={rail && !isCompact ? item.label : undefined}
                    to={item.to}
                  >
                    <span aria-hidden="true" className="app-sidebar__icon">{item.icon}</span>
                    <span className="app-sidebar__label">{item.label}</span>
                    {item.indicator != null && item.indicator !== '' && (
                      <span
                        aria-label={item.indicatorLabel}
                        className={`app-sidebar__indicator app-sidebar__indicator--${item.indicatorTone ?? 'neutral'}`}
                        title={item.indicatorLabel}
                      >
                        {item.indicator}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
            <div className="app-sidebar__footer">
              <span>{roleLabels[role]}</span>
              <span className="app-sidebar__footer-note">EasyLang</span>
            </div>
          </aside>
        </>
      )}

      <main className="app-main" id="main-content" tabIndex={-1}>
        {!hasSidebar && (
          <div className="app-contextbar">
            <div className="app-contextbar__path">
              <span>{roleLabels[role]}</span>
              <strong>{title ?? roleLabels[role]}</strong>
            </div>
            {navItems.length > 0 && (
              <nav aria-label={`${roleLabels[role]} navigation`} className="app-contextbar__nav">
                {navItems.map((item) => {
                  const itemPath = item.to.split(/[?#]/)[0]
                  const isActive = location.pathname === itemPath
                    || (!item.end && location.pathname.startsWith(`${itemPath}/`))
                  return (
                    <Link
                      aria-current={isActive ? 'page' : undefined}
                      className="app-contextbar__link"
                      key={item.to}
                      to={item.to}
                    >
                      <span aria-hidden="true" className="app-contextbar__icon">{item.icon}</span>
                      <span>{item.label}</span>
                      {item.indicator != null && item.indicator !== '' && (
                        <span className={`app-contextbar__indicator app-contextbar__indicator--${item.indicatorTone ?? 'neutral'}`} title={item.indicatorLabel}>
                          {item.indicator}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </nav>
            )}
          </div>
        )}
        {children}
      </main>

      {helpOpen && (
        <div className="app-help-overlay" onKeyDown={(event) => { if (event.key === 'Tab') { event.preventDefault(); helpClose.current?.focus() } }} onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false) }}>
          <section aria-labelledby="workspace-help-title" aria-modal="true" className="app-help-dialog" role="dialog">
            <div className="app-help-dialog__head">
              <div><CircleHelp size={21} aria-hidden="true" /><h2 id="workspace-help-title">{helpByRole[role].heading}</h2></div>
              <button aria-label="Close help" className="app-help-close" onClick={() => setHelpOpen(false)} ref={helpClose} type="button"><X size={19} /></button>
            </div>
            <p>Where you are: <strong>{title ?? roleLabels[role]}</strong></p>
            <ul>{helpItems.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        </div>
      )}
    </div>
  )
}
