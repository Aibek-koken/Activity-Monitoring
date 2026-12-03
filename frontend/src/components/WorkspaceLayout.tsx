import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, CircleHelp, FileText, Folder, LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { roleLabels } from '../lib/roles'
import type { Role } from '../types/auth'
import { BrandMark } from './BrandMark'
import { TranslatorNotificationCenter } from './TranslatorNotificationCenter'

export interface WorkspaceNavNode {
  label: string
  to?: string
  kind?: 'folder' | 'file'
  current?: boolean
  children?: WorkspaceNavNode[]
}

export interface WorkspaceNavItem {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  subItems?: WorkspaceNavNode[]
}

interface WorkspaceLayoutProps {
  role: Role
  title: string
  navItems: WorkspaceNavItem[]
  backTo?: string
  backLabel?: string
  children: ReactNode
}

const helpByRole: Record<Role, { heading: string; items: string[] }> = {
  TRANSLATOR: {
    heading: 'Translator guide',
    items: [
      'Activities lists the work assigned to you. Open an activity to record pages and time.',
      'The left tree shows your current activity; choose Activities or Back to activities to return to the list.',
      'On an activity, use the remaining estimate, version history, and correction panel when they appear.',
    ],
  },
  CHIEF_EDITOR: {
    heading: 'Chief Editor guide',
    items: [
      'Projects lists every project assigned to you. Use the arrow to collapse or expand the tree.',
      'Choose a project to see its open versions, then open a version to review its document and marks.',
      'A version appears under its project in the tree. Use Back or the project name to return to its queue.',
    ],
  },
  PROJECT_MANAGER: {
    heading: 'Project Manager guide',
    items: [
      'Projects shows your projects and activities. Add the responsible and supporting translators when you create an activity, or save a draft.',
      'The left tree lets you move between a project and its activities.',
      'Staffing shows translator availability and activity assignments.',
      'Edit requests contains requests to change existing daily records. Review the reason before deciding.',
      'Use the left navigation to switch sections and Back to staffing to return from edit requests.',
    ],
  },
}

const helpByPage: Record<string, string[]> = {
  Projects: ['Create a project, then open it to add activities.', 'Project status is based on its activities. The left tree lists every project and activity you manage.'],
  'Project details': ['Create an activity with a number, name and planned dates. Past start dates are allowed for earlier work.', 'Choose a responsible translator and optional support now, or save a draft and assign the team later.'],
  'Activity management': ['Edit an active activity’s number, name or planned dates from this page.', 'A draft needs a responsible translator before work starts. Add supporting translators here; use Staffing to replace the responsible person.'],
  'Assigned activities': [
    'Search by activity number or name. Responsible and Assisting show your assignment role.',
    'Open a row to record daily work, review remaining pages, and submit a version when ready.',
    'Use the filter button for status and assignment dates. Your filters remain when you return from an activity.',
  ],
  'Activity details': [
    'Record pages and time for the selected date. Rework pages reduce unfinished correction work only.',
    'Set the weekly remaining estimate and use version history to follow checks and corrections.',
    'The left tree shows this activity. Back to activities returns to your filtered list.',
  ],
  'Review queue': [
    'The left tree lists all your assigned projects. Use the chevron beside Projects to collapse it.',
    'Choose a project to see its open versions. Search and filters narrow the project queue.',
    'Weekly capacity compares your saved available hours with estimated checking time.',
  ],
  'Review detail': [
    'Open the document and add marks to explain changes. PDF marks appear beside the document.',
    'Save the checking time estimate, then approve or return the version with feedback.',
    'The project and version are shown in the left tree. Back to project returns to its queue.',
  ],
  'Translator staffing': [
    'The availability list shows translators with no open activities in your projects.',
    'Choose a project and activity to inspect assignments and replace a responsible translator.',
    'Edit requests in the left navigation contains requests to change past daily records.',
  ],
  'Edit requests': [
    'Read the translator’s reason before approving or declining a change to a past daily record.',
    'Approval allows one edit to that record. A decision is saved when you choose an action.',
    'Back to staffing returns to translator assignments and availability.',
  ],
}

function NavNodes({ nodes, currentUrl, collapseOthers = false }: { nodes: WorkspaceNavNode[]; currentUrl: string; collapseOthers?: boolean }) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => collapseOthers ? Object.fromEntries(
    nodes.filter((node) => node.children?.length && node.to !== currentUrl
      && !node.children.some((child) => child.current || child.to === currentUrl))
      .map((node) => [node.label, true]),
  ) : {})
  return <ul className="nav-sublist">
    {nodes.map((node, index) => {
      const isCurrent = node.current ?? (node.to ? currentUrl === node.to : node.kind !== 'folder' && !node.children?.length)
      const hasChildren = Boolean(node.children?.length)
      const expanded = !collapsed[node.label]
      return <li key={`${node.label}-${index}`}>
        <div className={`nav-subrow${isCurrent ? ' nav-subrow--current' : ''}`}>
          {node.kind === 'folder' || hasChildren ? <Folder size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}
          {node.to ? (
            <Link aria-current={isCurrent ? 'page' : undefined} className="nav-subitem" to={node.to} title={node.label}>{node.label}</Link>
          ) : (
            <span aria-current={isCurrent ? 'page' : undefined} className="nav-subitem" title={node.label}>{node.label}</span>
          )}
          {hasChildren && <button aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.label}`} className="nav-toggle nav-toggle--nested" onClick={() => setCollapsed((current) => ({ ...current, [node.label]: !current[node.label] }))} type="button">{expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>}
        </div>
        {hasChildren && expanded ? <NavNodes nodes={node.children!} currentUrl={currentUrl} collapseOthers={collapseOthers} /> : null}
      </li>
    })}
  </ul>
}

export function WorkspaceLayout({ role, title, navItems, backTo, backLabel, children }: WorkspaceLayoutProps) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [navigationHidden, setNavigationHidden] = useState(() => localStorage.getItem('easylang:navigation-hidden') === 'true')
  const [collapseState, setCollapseState] = useState<{ locationKey: string; items: Record<string, boolean> }>({ locationKey: '', items: {} })
  const helpTrigger = useRef<HTMLButtonElement>(null)
  const helpClose = useRef<HTMLButtonElement>(null)
  const accountWrap = useRef<HTMLDivElement>(null)
  const managerTreeKey = role === 'PROJECT_MANAGER'
    ? navItems[0]?.subItems?.map((project) => `${project.to}:${project.children?.length ?? 0}`).join('|')
    : ''

  useEffect(() => {
    if (role !== 'PROJECT_MANAGER') return
    const container = document.querySelector<HTMLElement>('.nav-group--project-tree > .nav-sublist')
      ?? document.querySelector<HTMLElement>('.workspace-sidebar__nav')
    const current = container?.querySelector<HTMLElement>('.nav-subrow--current')
    if (!container || !current) return
    const outer = container.getBoundingClientRect()
    const inner = current.getBoundingClientRect()
    if (inner.top < outer.top) container.scrollTop -= outer.top - inner.top + 8
    else if (inner.bottom > outer.bottom) container.scrollTop += inner.bottom - outer.bottom + 8
  }, [location.pathname, managerTreeKey, role])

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
    const nextHidden = !navigationHidden
    localStorage.setItem('easylang:navigation-hidden', String(nextHidden))
    setNavigationHidden(nextHidden)
  }

  const helpItems = helpByPage[title] ?? helpByRole[role].items
  const locationKey = `${location.pathname}:${new URLSearchParams(location.search).get('project') ?? ''}`
  const collapsed = collapseState.locationKey === locationKey ? collapseState.items : {}

  return (
    <div className={`workspace-shell workspace-shell--refresh${navigationHidden ? ' workspace-shell--nav-hidden' : ''}`}>
      <header className="workspace-topbar">
        <div className="workspace-topbar__identity">
          <button aria-controls="workspace-navigation" aria-expanded={!navigationHidden} aria-label={navigationHidden ? 'Show navigation' : 'Hide navigation'} className="toolbar-navigation-toggle" onClick={toggleNavigation} type="button"><PanelLeftOpen size={20} aria-hidden="true" /></button><BrandMark compact />
        </div>
        <strong className="workspace-topbar__title">{title}</strong>
        <div className="workspace-topbar__actions">
          <button className="workspace-help-button" ref={helpTrigger} type="button" onClick={() => setHelpOpen(true)}><CircleHelp size={18} aria-hidden="true" /><span>Help</span></button>
          {(role === 'TRANSLATOR' || role === 'PROJECT_MANAGER') && <TranslatorNotificationCenter />}
          <div className="workspace-account-wrap" ref={accountWrap}>
            <button aria-expanded={accountOpen} aria-label={`Profile: ${user?.fullName ?? roleLabels[role]}`} className="workspace-account" onClick={() => setAccountOpen((open) => !open)} type="button">
              <span className="user-chip__avatar" aria-hidden="true">{user?.initials}</span>
              <span className="workspace-account__text"><strong>{user?.fullName}</strong><small>{user?.email}</small></span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            {accountOpen && <div className="workspace-account-popover" role="status"><strong>{user?.fullName}</strong><span>{roleLabels[role]}</span><small>{user?.email}</small></div>}
          </div>
          <button aria-busy={isLoggingOut} aria-label="Sign out" className="workspace-signout" disabled={isLoggingOut} type="button" onClick={() => void handleLogout()}><LogOut size={17} aria-hidden="true" /><span>{isLoggingOut ? 'Signing out…' : 'Sign out'}</span></button>
        </div>
      </header>
      <div className="workspace-navigation">
        <button
          aria-controls="workspace-navigation"
          aria-expanded={!navigationHidden}
          aria-label={navigationHidden ? 'Show navigation' : 'Hide navigation'}
          className="workspace-navigation-toggle"
          onClick={toggleNavigation}
          title={navigationHidden ? 'Show navigation' : 'Hide navigation'}
          type="button"
        >{navigationHidden ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}</button>
        <aside className="workspace-sidebar" hidden={navigationHidden} id="workspace-navigation">
        <nav aria-label="Workspace navigation" className="workspace-sidebar__nav">
          <p className="workspace-sidebar__role">{roleLabels[role]}</p>
          {navItems.map((item) => {
            const itemPath = item.to.split(/[?#]/)[0]
            const isActive = location.pathname === itemPath
              || (!item.end && location.pathname.startsWith(`${itemPath}/`))
            const hasChildren = Boolean(item.subItems?.length)
            const expanded = collapsed[item.to] === undefined ? (role !== 'PROJECT_MANAGER' || isActive) : !collapsed[item.to]
            return <div className={`nav-group${role === 'PROJECT_MANAGER' && item.to === '/project-manager/projects' ? ' nav-group--project-tree' : ''}`} key={item.to}>
              <div className={`nav-root${isActive ? ' nav-root--active' : ''}`}>
                <Link
                  aria-current={isActive && (!hasChildren || (location.pathname === itemPath && !location.search)) ? 'page' : undefined}
                  className="nav-item"
                  to={item.to}
                >{item.icon}<span>{item.label}</span></Link>
                {hasChildren && <button
                  aria-expanded={expanded}
                  aria-label={`${expanded ? 'Collapse' : 'Expand'} ${item.label}`}
                  className="nav-toggle"
                  onClick={() => setCollapseState({ locationKey, items: { ...collapsed, [item.to]: !collapsed[item.to] } })}
                  type="button"
                >{expanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}</button>}
              </div>
              {hasChildren && expanded && <NavNodes key={`${locationKey}:${managerTreeKey}`} nodes={item.subItems!} currentUrl={`${location.pathname}${location.search}`} collapseOthers={role === 'PROJECT_MANAGER'} />}
            </div>
          })}
        </nav>
        </aside>
      </div>

      <main className="workspace-main">
        {backTo && <div className="workspace-back-wrap"><Link className="workspace-back" to={backTo}><ArrowLeft size={17} aria-hidden="true" />{backLabel ?? 'Back'}</Link></div>}
        {children}
      </main>

      {helpOpen && <div className="workspace-help-overlay" onKeyDown={(event) => { if (event.key === 'Tab') { event.preventDefault(); helpClose.current?.focus() } }} onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false) }}>
        <section aria-labelledby="workspace-help-title" aria-modal="true" className="workspace-help-dialog" role="dialog">
          <div className="workspace-help-dialog__head"><div><CircleHelp size={21} aria-hidden="true" /><h2 id="workspace-help-title">{helpByRole[role].heading}</h2></div><button aria-label="Close help" className="workspace-help-close" onClick={() => setHelpOpen(false)} ref={helpClose} type="button"><X size={19} /></button></div>
          <p>Where you are: <strong>{title}</strong></p>
          <ul>{helpItems.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      </div>}
    </div>
  )
}
