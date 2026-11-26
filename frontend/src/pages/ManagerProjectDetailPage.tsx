import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, ClipboardList, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate } from '../lib/activity-format'
import { ApiError, projectManagerApi, type ManagerProject } from '../lib/api'

export function ManagerProjectDetailPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const navigate = useNavigate()
  const { projects, reload } = useManagerProjects()
  const [project, setProject] = useState<ManagerProject | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError('')
    setProject(null)
    void projectManagerApi.project(id).then(setProject)
      .catch((caught) => setError(caught instanceof ApiError && caught.status === 404 ? 'Project not found in your workspace.' : 'Project could not be loaded.'))
      .finally(() => setLoading(false))
  }, [id])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!number.trim() || !name.trim() || !startDate || !dueDate) { setFormError('Complete every activity field.'); return }
    if (startDate > dueDate) { setFormError('Due date must be on or after the start date.'); return }
    setSaving(true)
    try {
      const activity = await projectManagerApi.createActivity(id, { number: number.trim(), name: name.trim(), startDate, dueDate })
      await reload()
      navigate(`/project-manager/projects/${id}/activities/${activity.id}`)
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Activity could not be created. Try again.')
    } finally { setSaving(false) }
  }

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Project details" backTo="/project-manager/projects" backLabel="Back to projects" navItems={managerNavigation(projects)}>
    <div className="workspace-content manager-projects-page">
      {loading ? <p>Loading project…</p> : error || !project ? <p role="alert">{error || 'Project not found.'}</p> : <>
        <section className="workspace-hero"><div><h1>{project.name}</h1><p>Created {formatDate(project.createdDate)} · {project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'}</p></div></section>
        <form className="profile-card manager-create" onSubmit={(event) => void create(event)}>
          <div className="manager-create__heading"><ClipboardList size={22} aria-hidden="true" /><div><h2>New activity</h2><p>Set the planned dates, then assign a responsible translator on the next page.</p></div></div>
          <div className="manager-create__grid"><label>Activity number<input maxLength={40} onChange={(event) => setNumber(event.target.value)} placeholder="e.g. EL-2026-003" value={number} /></label><label>Activity name<input maxLength={220} onChange={(event) => setName(event.target.value)} placeholder="Document or task name" value={name} /></label><label>Start date<input onChange={(event) => setStartDate(event.target.value)} type="date" value={startDate} /></label><label>Due date<input min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} type="date" value={dueDate} /></label></div>
          <button className="button button--primary" disabled={saving} type="submit"><Plus size={17} aria-hidden="true" />{saving ? 'Creating…' : 'Create activity'}</button>
          {formError && <p className="manager-form-error" role="alert">{formError}</p>}
        </form>
        <section className="profile-card manager-project-list"><div className="manager-list-head"><div><h2>Activities</h2><p>Open an activity to see its assignment.</p></div></div>
          {project.activities.length === 0 ? <p className="manager-empty">No activities yet. Create one above to start this project.</p> : <div className="manager-project-rows">{project.activities.map((activity) => <Link className="manager-project-row" key={activity.id} to={`/project-manager/projects/${id}/activities/${activity.id}`}><span className="manager-project-row__icon"><ClipboardList size={19} aria-hidden="true" /></span><span><strong>{activity.number} · {activity.name}</strong><small>{activity.responsibleTranslatorName || 'No responsible translator yet'}</small></span><span className="manager-project-row__status">{activity.status.replaceAll('_', ' ').toLowerCase()}</span><ArrowRight size={18} aria-hidden="true" /></Link>)}</div>}
        </section>
      </>}
    </div>
  </WorkspaceLayout>
}
