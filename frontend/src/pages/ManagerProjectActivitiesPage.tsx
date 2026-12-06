import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRight, Pencil, Plus, RefreshCw } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { FilterBar, FilterField, FilterSearch } from '../components/FilterBar'
import { managerNavigation, useManagerProject, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { ActivityLabel, NoDataPanel, StatusBadge } from '../components/Presentation'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { activityStatusLabels, formatDate } from '../lib/activity-format'
import { ApiError, projectManagerApi } from '../lib/api'
import type { ActivityStatus } from '../types/activity'

export function projectSections(projectId: number) {
  return [
    { label: 'Activities', to: `/project-manager/projects/${projectId}`, end: true },
    { label: 'New activity', to: `/project-manager/projects/${projectId}/activities/new` },
  ]
}

export function ManagerProjectActivitiesPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const location = useLocation()
  const navigate = useNavigate()
  const { projects, reload: reloadProjects } = useManagerProjects()
  const { project, loading, error, reload } = useManagerProject(id)
  const { notify, flash } = useMutationFeedback()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [fieldError, setFieldError] = useState('')
  const handledRouteState = useRef(false)
  const query = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  useUnsavedChanges(Boolean(editing && project && name !== project.name))

  useEffect(() => {
    if (project) setName(project.name)
  }, [project])

  useEffect(() => {
    if (!project || loading) return
    const state = location.state as { createdActivityNumber?: string; createdProjectName?: string } | null
    if (!state) return
    // React StrictMode invokes this effect twice in development. Notify once.
    if (handledRouteState.current) return
    handledRouteState.current = true
    if (state.createdProjectName) {
      notify({ message: `Project created · ${state.createdProjectName}`, tone: 'success' })
      flash('project-heading', 'Added')
    }
    if (state.createdActivityNumber) {
      const created = project.activities.find((activity) => activity.number === state.createdActivityNumber)
      if (created) {
        notify({ message: `Activity added · ${created.number} · ${created.name}`, tone: 'success' })
        flash(`activity-${created.id}`, 'Added')
      }
    }
    navigate(location.pathname, { replace: true, state: null })
  }, [flash, loading, location.pathname, location.state, navigate, notify, project])

  const saveProject = async (event: FormEvent) => {
    event.preventDefault()
    if (!project) return
    if (!name.trim()) { setFieldError('Enter a project name.'); return }
    setSaving(true)
    setFieldError('')
    const previous = project.name
    try {
      const updated = await projectManagerApi.updateProject(id, name.trim())
      setEditing(false)
      notify({
        message: `Project renamed · ${previous} → ${updated.name}`,
        tone: 'success',
        undo: {
          mode: 'inverse',
          run: async () => {
            await projectManagerApi.updateProject(id, previous)
            await Promise.all([reload(), reloadProjects()])
          },
          revertedMessage: `Project name restored to ${previous}`,
        },
      })
      flash('project-heading', 'Updated')
      await Promise.all([reload(), reloadProjects()])
    } catch (caught) {
      setFieldError(caught instanceof ApiError ? caught.message : 'Project could not be updated. Try again.')
    } finally {
      setSaving(false)
    }
  }

  const activities = project?.activities ?? []
  const normalizedQuery = query.trim().toLowerCase()
  const visible = activities.filter((activity) => (
    (!status || activity.status === status)
    && (!normalizedQuery || `${activity.number} ${activity.name}`.toLowerCase().includes(normalizedQuery))
  ))

  const setFilter = (key: string, value: string) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  }

  return (
    <WorkspaceLayout navItems={managerNavigation(projects)} role="PROJECT_MANAGER" title="Project details">
      <PageTemplate
        actions={project ? (
          <>
            <button className="button button--secondary" onClick={() => { setEditing((value) => !value); setFieldError(''); setName(project.name) }} type="button">
              <Pencil size={16} aria-hidden="true" /> {editing ? 'Cancel editing' : 'Edit project'}
            </button>
            <Link className="button button--primary" data-primary-action="true" to={`/project-manager/projects/${id}/activities/new`}>
              <Plus size={16} aria-hidden="true" /> New activity
            </Link>
          </>
        ) : undefined}
        backLabel="Projects"
        backTo="/project-manager/projects"
        breadcrumb={[
          { label: 'Projects', to: '/project-manager/projects' },
          { label: project?.name ?? 'Project', to: `/project-manager/projects/${id}` },
          { label: 'Activities' },
        ]}
        description={project ? `Created ${formatDate(project.createdDate)}` : undefined}
        sectionNav={project ? projectSections(id) : undefined}
        title={project ? `${project.name} — Activities` : 'Project activities'}
      >
        {loading && <section aria-busy="true" className="feature-card" role="status">Loading project…</section>}
        {!loading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={() => void reload()} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}

        {!loading && project && (
          <div id="project-heading" className="activity-section-stack">
            {editing && (
              <form className="activity-section-card" onSubmit={(event) => void saveProject(event)}>
                <div className="section-heading-v2">
                  <div><h2>Edit project name</h2><p>The name appears in every breadcrumb and activity label.</p></div>
                </div>
                <div className="filter-bar__grid">
                  <FilterField htmlFor="project-name" label="Project name">
                    <input id="project-name" maxLength={180} onChange={(event) => setName(event.target.value)} value={name} />
                  </FilterField>
                </div>
                {fieldError && <p className="field-error" role="alert">{fieldError}</p>}
                <button className="button button--primary" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save project'}</button>
              </form>
            )}

            <FilterBar label="Filter project activities">
              <FilterField className="filter-field--search" htmlFor="project-activity-search" label="Search">
                <FilterSearch
                  id="project-activity-search"
                  onChange={(value) => setFilter('q', value)}
                  placeholder="Activity number or name"
                  value={query}
                />
              </FilterField>
              <FilterField htmlFor="project-activity-status" label="Status">
                <select id="project-activity-status" onChange={(event) => setFilter('status', event.target.value)} value={status}>
                  <option value="">All statuses</option>
                  {(Object.entries(activityStatusLabels) as [ActivityStatus, string][]).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </FilterField>
            </FilterBar>

            {activities.length === 0 ? (
              <NoDataPanel
                title="No activities yet"
                action={<Link className="button button--primary" to={`/project-manager/projects/${id}/activities/new`}>Create the first activity</Link>}
              >
                <p>Add an activity with planned dates, then assign a responsible translator.</p>
              </NoDataPanel>
            ) : visible.length === 0 ? (
              <NoDataPanel title="No activities match these filters">
                <p>Try another status or search term.</p>
              </NoDataPanel>
            ) : (
              <section aria-label="Project activities" className="monitoring-activity-list">
                <div className="activity-list__heading">
                  <h2>{visible.length} {visible.length === 1 ? 'activity' : 'activities'}</h2>
                  <span>Open an activity to see progress, estimates and assignment.</span>
                </div>
                {visible.map((activity) => (
                  <Link className="monitoring-activity-row" id={`activity-${activity.id}`} key={activity.id} to={`/project-manager/projects/${id}/activities/${activity.id}`}>
                    <span>
                      <ActivityLabel name={activity.name} number={activity.number} project={project?.name} />
                      <small>{activity.responsibleTranslatorName ? `Responsible: ${activity.responsibleTranslatorName}` : 'No responsible translator yet'}{activity.assistantTranslators?.length ? ` · ${activity.assistantTranslators.length} supporting` : ''}</small>
                    </span>
                    <span className="monitoring-activity-row__meta">
                      <StatusBadge status={activity.status as ActivityStatus} />
                      <small>{activity.startDate && activity.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Planned dates not set'}</small>
                    </span>
                    <ArrowRight aria-hidden="true" size={18} />
                  </Link>
                ))}
              </section>
            )}
          </div>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
