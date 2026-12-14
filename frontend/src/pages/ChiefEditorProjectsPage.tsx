import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, Clock3, RefreshCw, Search, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { chiefEditorNavigation } from '../components/ChiefEditorNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { SummaryStrip } from '../components/Presentation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatCheckingTime, toNumberOrNull } from '../lib/activity-format'
import { chiefEditorApi } from '../lib/api'
import type { AssignedProject, ReviewWorkload } from '../types/review'
import { reviewIsUrgent } from '../lib/review-attention'

interface ProjectRow extends AssignedProject {
  openCount: number
  knownHours: number
  missingEstimates: number
  oldestSubmittedAt: string | null
  loadError: boolean
  newCount: number
  urgentCount: number
}

function projectUrgency(project: ProjectRow) {
  if (project.openCount === 0) return { label: 'Clear', tone: 'positive' as const }
  if (project.missingEstimates > 0) return { label: 'Estimate needed', tone: 'warning' as const }
  const oldest = project.oldestSubmittedAt ? Date.parse(project.oldestSubmittedAt) : null
  const days = oldest == null ? 0 : Math.floor((Date.now() - oldest) / 86_400_000)
  if (days >= 3) return { label: `Waiting ${days} days`, tone: 'warning' as const }
  return { label: 'In queue', tone: 'neutral' as const }
}

export function ChiefEditorProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([])
  const [workload, setWorkload] = useState<ReviewWorkload | null>(null)
  const [query, setQuery] = useState('')
  const [editorFilter, setEditorFilter] = useState('')
  const [coverageFilter, setCoverageFilter] = useState<'' | 'covered' | 'missing'>('')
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
      const rows = await Promise.all(projectResult.projects.map(async (project): Promise<ProjectRow> => {
        try {
          const queue = await chiefEditorApi.reviews(0, 100, project.id)
          const remaining = queue.totalPages > 1 ? await Promise.all(Array.from({ length: queue.totalPages - 1 }, (_, page) =>
            chiefEditorApi.reviews(page + 1, 100, project.id))) : []
          const reviews = [queue, ...remaining].flatMap((page) => page.reviews)
          const knownHours = reviews.reduce((total, review) => total + (toNumberOrNull(review.expectedCheckingHours) ?? 0), 0)
          const submitted = reviews.map((review) => review.submittedAt).filter(Boolean).sort()
          return {
            ...project,
            openCount: queue.totalElements,
            knownHours,
            missingEstimates: reviews.filter((review) => review.expectedCheckingHours == null).length,
            newCount: reviews.filter((review) => review.newReview).length,
            urgentCount: reviews.filter((review) => reviewIsUrgent(review)).length,
            oldestSubmittedAt: submitted[0] ?? null,
            loadError: false,
          }
        } catch {
          return { ...project, openCount: 0, knownHours: 0, missingEstimates: 0, oldestSubmittedAt: null, loadError: true, newCount: 0, urgentCount: 0 }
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
  useEffect(() => {
    const refresh = () => { if (!document.hidden) void load() }
    const timer = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [load])

  const knownHours = toNumberOrNull(workload?.knownExpectedHours)
  const availableHours = toNumberOrNull(workload?.availableWeeklyHours)
  const remainingHours = toNumberOrNull(workload?.remainingHours)
  const overBy = availableHours != null && knownHours != null ? knownHours - availableHours : null
  const queueExceeds = Boolean(workload?.queueExceedsWeek) || (overBy != null && overBy > 0)
  const headline = availableHours == null
    ? 'Weekly availability is not set'
    : queueExceeds
      ? `Over your ${formatCheckingTime(availableHours)} week by ${formatCheckingTime(overBy ?? Math.abs(remainingHours ?? 0))}`
      : workload?.completeForecast
        ? `Fits within your ${formatCheckingTime(availableHours)} week`
        : `Known hours fit within ${formatCheckingTime(availableHours)}`

  const normalizedQuery = query.trim().toLowerCase()
  const editorOptions = [...new Set(projects.flatMap((project) => [project.responsibleEditorName, ...(project.additionalEditorNames ?? [])]).filter((name): name is string => Boolean(name)))].sort()
  const visible = projects
    .filter((project) => {
      const editorNames = [project.responsibleEditorName, ...(project.additionalEditorNames ?? [])].filter(Boolean).join(' ')
      const hasResponsible = Boolean(project.responsibleEditorName)
      return (!normalizedQuery || `${project.projectName} ${editorNames}`.toLowerCase().includes(normalizedQuery))
        && (!editorFilter || project.responsibleEditorName === editorFilter || (project.additionalEditorNames ?? []).includes(editorFilter))
        && (!coverageFilter || (coverageFilter === 'covered' ? hasResponsible : !hasResponsible))
    })
    .sort((a, b) => {
      const aUrgent = a.urgentCount > 0
      const bUrgent = b.urgentCount > 0
      if (aUrgent !== bUrgent) return Number(bUrgent) - Number(aUrgent)
      if (a.newCount !== b.newCount) return b.newCount - a.newCount
      if (a.openCount !== b.openCount) return b.openCount - a.openCount
      return (a.oldestSubmittedAt ?? '').localeCompare(b.oldestSubmittedAt ?? '')
    })
  const urgent = projects.filter((project) => project.openCount > 0
    && (project.missingEstimates > 0 || projectUrgency(project).tone === 'warning')).length

  return (
    <WorkspaceLayout navItems={chiefEditorNavigation(projects, workload)} role="CHIEF_EDITOR" title="Projects">
      <PageTemplate
        breadcrumb={[
          { label: 'Projects' },
        ]}
        description="Projects first: see which ones need attention and where to review first, then open a project."
        title="Projects"
      >
        <SummaryStrip
          headline={headline}
          link={{ label: 'Workload', to: '/chief-editor/workload' }}
          metrics={[
            { label: 'Projects', value: projects.length },
            { label: 'Open versions', value: workload?.openCount ?? '—' },
            { label: 'Need attention', value: urgent },
          ]}
          note={workload?.missingEstimateCount
            ? `${workload.missingEstimateCount} open ${workload.missingEstimateCount === 1 ? 'version has' : 'versions have'} no checking-time estimate.`
            : 'No open version is missing a checking-time estimate.'}
          tone={urgent > 0 ? 'warning' : 'neutral'}
        />

        <section className="profile-card editor-project-monitor" aria-labelledby="editor-project-monitor-title">
          <div className="manager-list-head">
            <div>
              <h2 id="editor-project-monitor-title">Assigned projects</h2>
              <p>{loading ? 'Loading…' : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'} · attention first`}</p>
            </div>
            <label>Search projects
              <span className="filter-search">
                <Search aria-hidden="true" size={17} />
                <input onChange={(event) => setQuery(event.target.value)} placeholder="Project or editor name" type="search" value={query} />
              </span>
            </label>
          </div>
          <div className="editor-project-filters">
            <label>Chief Editor
              <select onChange={(event) => setEditorFilter(event.target.value)} value={editorFilter}>
                <option value="">All Chief Editors</option>
                {editorOptions.map((editor) => <option key={editor} value={editor}>{editor}</option>)}
              </select>
            </label>
            <label>Coverage
              <select onChange={(event) => setCoverageFilter(event.target.value as typeof coverageFilter)} value={coverageFilter}>
                <option value="">All projects</option>
                <option value="covered">Covered</option>
                <option value="missing">Needs editor</option>
              </select>
            </label>
            <button className="button button--secondary button--compact" onClick={() => { setQuery(''); setEditorFilter(''); setCoverageFilter('') }} type="button">Clear filters</button>
          </div>

          {loading && <p role="status">Loading assigned projects and queues…</p>}
          {!loading && error && (
            <div className="inline-error" role="alert">
              <AlertCircle aria-hidden="true" size={20} />
              <p>{error}</p>
              <button className="button button--secondary" onClick={() => void load()} type="button"><RefreshCw size={16} /> Retry</button>
            </div>
          )}
          {!loading && !error && projects.length === 0 && (
            <p className="manager-empty">No projects are assigned to you yet.</p>
          )}
          {!loading && !error && projects.length > 0 && visible.length === 0 && (
            <p className="manager-empty">No project matches these filters.</p>
          )}
          {!loading && !error && visible.length > 0 && (
            <div className="editor-project-monitor__rows">
              {visible.map((project) => {
                const urgency = project.loadError ? { label: 'Queue unavailable', tone: 'neutral' as const } : projectUrgency(project)
                const responsibleEditor = project.responsibleEditorName
                const supportingEditors = project.additionalEditorNames ?? []
                return (
                  <Link className="editor-project-monitor__row" key={project.id} to={`/chief-editor/queue?project=${project.id}`}>
                    <span className="editor-project-monitor__identity">
                      <strong>{project.projectName}</strong>
                      {project.urgentCount > 0
                        ? <span className="attention-badge attention-badge--urgent">{project.urgentCount} review due soon</span>
                        : project.newCount > 0 && <span className="attention-badge attention-badge--new">{project.newCount} new</span>}
                      <small>{project.responsible ? 'Responsible Chief Editor' : 'Assisting Chief Editor'}</small>
                    </span>
                    <span className="editor-project-monitor__editors">
                      <span>Responsible editor</span>
                      <strong>{responsibleEditor ?? 'Not assigned'}</strong>
                      <small>{supportingEditors.length ? `Supporting: ${supportingEditors.join(', ')}` : 'No supporting editors'}</small>
                    </span>
                    <span className="editor-project-monitor__metric">
                      <span>Open versions</span>
                      <strong>{project.loadError ? '—' : project.openCount}</strong>
                    </span>
                    <span className="editor-project-monitor__metric">
                      <span>Known hours</span>
                      <strong>{project.loadError ? '—' : project.knownHours > 0 ? formatCheckingTime(project.knownHours) : project.openCount > 0 && project.missingEstimates > 0 ? 'Estimate needed' : '0'}</strong>
                    </span>
                    <span className="editor-project-monitor__metric">
                      <span>Oldest version</span>
                      <strong>{project.oldestSubmittedAt
                        ? <><Clock3 aria-hidden="true" size={13} /> {(() => {
                            const days = Math.max(0, Math.floor((Date.now() - Date.parse(project.oldestSubmittedAt!)) / 86_400_000))
                            return days === 0 ? 'Submitted today' : `${days} ${days === 1 ? 'day' : 'days'} waiting`
                          })()}</>
                        : 'No open version'}</strong>
                    </span>
                    <span className={`editor-urgency editor-urgency--${urgency.tone}`}>
                      {urgency.tone === 'warning' && <TriangleAlert aria-hidden="true" size={13} />} {urgency.label}
                    </span>
                    <ArrowRight aria-hidden="true" size={18} />
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </PageTemplate>
    </WorkspaceLayout>
  )
}
