import { useCallback, useEffect, useState } from 'react'
import { Activity, BarChart3, ClipboardCheck, FolderKanban, Gauge, TrendingUp, UsersRound } from 'lucide-react'
import { ApiError, projectManagerApi, type ManagerProject } from '../lib/api'
import type { WorkspaceNavItem } from './WorkspaceLayout'

export function useManagerProjects() {
  const [projects, setProjects] = useState<ManagerProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await projectManagerApi.projects()
      setProjects(response.projects)
    } catch {
      setError('Projects could not be loaded. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { void reload() }, [reload])
  return { projects, loading, error, reload }
}

export function useManagerProject(projectId: number) {
  const [project, setProject] = useState<ManagerProject | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setProject(await projectManagerApi.project(projectId))
    } catch (caught) {
      setError(caught instanceof ApiError && caught.status === 404
        ? 'Project not found in your workspace.'
        : 'Project could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [projectId])
  useEffect(() => { void reload() }, [reload])
  return { project, loading, error, reload }
}

/**
 * Project Manager navigation: one entry per destination, no record-level tree.
 * Activity Progress and Monitoring are merged into a single monitoring entry.
 */
export function managerNavigation(projects?: ManagerProject[]): WorkspaceNavItem[] {
  void projects
  return [
    { to: '/project-manager', label: 'Command center', icon: <Gauge size={18} aria-hidden="true" />, end: true },
    { to: '/project-manager/projects', label: 'Projects', icon: <FolderKanban size={18} aria-hidden="true" /> },
    { to: '/project-manager/progress', label: 'Activity monitoring', icon: <BarChart3 size={18} aria-hidden="true" /> },
    { to: '/project-manager/performance', label: 'Performance', icon: <TrendingUp size={18} aria-hidden="true" /> },
    { to: '/project-manager/staffing', label: 'Staffing', icon: <UsersRound size={18} aria-hidden="true" /> },
    { to: '/project-manager/chief-editors', label: 'Chief Editors', icon: <Activity size={18} aria-hidden="true" /> },
    { to: '/project-manager/requests', label: 'Edit requests', icon: <ClipboardCheck size={18} aria-hidden="true" /> },
  ]
}
