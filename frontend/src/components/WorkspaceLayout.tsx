import { useState, type ReactNode } from 'react'
import { LogOut } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { roleLabels } from '../lib/roles'
import type { Role } from '../types/auth'
import { BrandMark } from './BrandMark'
import { TranslatorNotificationCenter } from './TranslatorNotificationCenter'

interface WorkspaceNavItem {
  to: string
  label: string
  icon: ReactNode
  end?: boolean
  subItems?: Array<{ label: string; to?: string }>
}

interface WorkspaceLayoutProps {
  role: Role
  title: string
  navItems: WorkspaceNavItem[]
  children: ReactNode
}

export function WorkspaceLayout({ role, title, navItems, children }: WorkspaceLayoutProps) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-sidebar__header">
          <BrandMark compact />
        </div>
        <div className="workspace-sidebar__role">
          <span>Workspace</span>
          <strong>{roleLabels[role]}</strong>
        </div>
        <nav aria-label="Workspace navigation" className="workspace-sidebar__nav">
          {navItems.map((item) => {
            const itemPath = item.to.split(/[?#]/)[0]
            const isActive = location.pathname === itemPath
              || (!item.end && location.pathname.startsWith(`${itemPath}/`))
            return <div className="nav-group" key={item.to}>
              <Link
                aria-current={isActive && !item.subItems?.length ? 'page' : undefined}
                className={`nav-item${isActive ? ' nav-item--active' : ''}`}
                to={item.to}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
              {isActive && item.subItems && item.subItems.length > 0 && (
                <ol className="nav-sublist">
                  {item.subItems.map((subItem, index) => (
                    <li key={`${subItem.label}-${index}`}>
                      {subItem.to ? (
                        <Link className="nav-subitem" to={subItem.to} title={subItem.label}>{subItem.label}</Link>
                      ) : (
                        <span aria-current="page" className="nav-subitem nav-subitem--current" title={subItem.label}>{subItem.label}</span>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          })}
        </nav>
        <div className="workspace-sidebar__footer">
          <div className="user-chip">
            <span className="user-chip__avatar" aria-hidden="true">{user?.initials}</span>
            <span>
              <strong>{user?.fullName}</strong>
              <small>{user?.email}</small>
            </span>
          </div>
          <button
            aria-busy={isLoggingOut}
            className="button button--ghost button--full"
            disabled={isLoggingOut}
            type="button"
            onClick={() => void handleLogout()}
          >
            <LogOut size={18} aria-hidden="true" />
            {isLoggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <strong>{title}</strong>
          <div className="workspace-topbar__actions">
            <span>{roleLabels[role]}</span>
            {(role === 'TRANSLATOR' || role === 'PROJECT_MANAGER') && <TranslatorNotificationCenter />}
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}
