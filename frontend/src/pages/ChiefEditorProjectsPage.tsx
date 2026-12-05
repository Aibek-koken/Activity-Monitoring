import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { chiefEditorNavigation } from '../components/ChiefEditorNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { NoDataPanel } from '../components/Presentation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate } from '../lib/activity-format'
import { chiefEditorApi } from '../lib/api'
import type { AssignedProject, ReviewWorkload } from '../types/review'

interface ProjectRow extends AssignedProject {
  openCount: number | null
}

export function ChiefEditorProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([])
  const [workload, setWorkload] = useState<ReviewWorkload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [projectResult, workloadResult] = await Promise.all([
        chiefEditorApi.projects(),
        chiefEditorApi.workload(),
      ])
      const rows = await Promise.all(projectResult.projects.map(async (project) => {
        try {
          const queue = await chiefEditorApi.reviews(0, 1, project.id)
          return { ...project, openCount: queue.totalElements }
        } catch {
          return { ...project, openCount: null }
        }
      }))
      setProjects(rows)
      setWorkload(workloadResult)
    } catch {
      setError('Projects could not be loaded. Check the API connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  return (
    <WorkspaceLayout navItems={chiefEditorNavigation(projects, workload)} role="CHIEF_EDITOR" title="My projects">
      <PageTemplate
        backLabel="Review queue"
        backTo="/chief-editor"
        breadcrumb={[
          { label: 'Review queue', to: '/chief-editor' },
          { label: 'My projects' },
        ]}
        description="Your responsible and assisting Chief Editor roles. Select a project to open its filtered review queue."
        title="My projects"
      >
        {loading && <section aria-busy="true" className="feature-card" role="status">Loading projects…</section>}
        {!loading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={() => void load()} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}
        {!loading && !error && projects.length === 0 && (
          <NoDataPanel title="No projects assigned">
            <p>A Project Manager must assign you as a responsible or assisting Chief Editor.</p>
          </NoDataPanel>
        )}
        {!loading && !error && projects.length > 0 && (
          <div className="editor-projects-grid">
            {projects.map((project) => (
              <Link className="editor-project-card" key={project.id} to={`/chief-editor?project=${project.id}`}>
                <strong>{project.projectName}</strong>
                <span>{project.responsible ? 'Responsible Chief Editor' : 'Assisting Chief Editor'}</span>
                <span>{project.openCount == null ? 'Open review count unavailable' : `${project.openCount} open ${project.openCount === 1 ? 'version' : 'versions'}`}</span>
                <small>Assigned {formatDate(project.createdDate)}</small>
                <span className="summary-strip__link">Open queue <ArrowRight aria-hidden="true" size={14} /></span>
              </Link>
            ))}
          </div>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
