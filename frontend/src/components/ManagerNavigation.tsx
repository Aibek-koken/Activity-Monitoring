import { useCallback, useEffect, useState } from 'react'
import { Activity, BarChart3, ClipboardCheck, FolderKanban, UsersRound } from 'lucide-react'
import { projectManagerApi, type ManagerProject } from '../lib/api'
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

export function managerNavigation(projects: ManagerProject[]): WorkspaceNavItem[] {
  return [
    {
      to: '/project-manager/projects', label: 'Projects', icon: <FolderKanban size={18} aria-hidden="true" />,
      subItems: projects.map((project) => ({
        label: project.name, to: `/project-manager/projects/${project.id}`, kind: 'folder' as const,
        children: project.activities.map((activity) => ({
          label: `${activity.number} · ${activity.name}`,
          to: `/project-manager/projects/${project.id}/activities/${activity.id}`,
          kind: 'file' as const,
        })),
      })),
    },
    { to: '/project-manager/staffing', label: 'Staffing', icon: <UsersRound size={18} aria-hidden="true" />, end: true },
    { to: '/project-manager/chief-editors', label: 'Chief Editors', icon: <UsersRound size={18} aria-hidden="true" /> },
    { to: '/project-manager/progress', label: 'Activity Progress', icon: <BarChart3 size={18} aria-hidden="true" /> },
    { to: '/project-manager', label: 'Monitoring', icon: <Activity size={18} aria-hidden="true" />, end: true },
    { to: '/project-manager/requests', label: 'Edit requests', icon: <ClipboardCheck size={18} aria-hidden="true" /> },
  ]
}
