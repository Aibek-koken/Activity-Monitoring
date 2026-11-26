import { useEffect, useState } from 'react'
import { CalendarDays, UserRoundCheck } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate } from '../lib/activity-format'
import { ApiError, projectManagerApi, type ManagerActivity, type ManagerTranslatorOption } from '../lib/api'

export function ManagerActivityDetailPage() {
  const { projectId, activityId } = useParams()
  const project = Number(projectId)
  const activityKey = Number(activityId)
  const { projects, reload } = useManagerProjects()
  const [activity, setActivity] = useState<ManagerActivity | null>(null)
  const [translators, setTranslators] = useState<ManagerTranslatorOption[]>([])
  const [translatorId, setTranslatorId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    setLoading(true)
    setError('')
    setActivity(null)
    void Promise.all([projectManagerApi.activity(project, activityKey), projectManagerApi.translators()])
      .then(([item, people]) => { setActivity(item); setTranslators(people) })
      .catch((caught) => setError(caught instanceof ApiError && caught.status === 404 ? 'Activity not found in your projects.' : 'Activity could not be loaded.'))
      .finally(() => setLoading(false))
  }, [project, activityKey])

  const assign = async () => {
    if (!translatorId) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const updated = await projectManagerApi.assignResponsible(project, activityKey, Number(translatorId))
      setActivity(updated)
      setMessage(`${updated.responsibleTranslatorName} is now responsible for this activity.`)
      await reload()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Assignment could not be saved. Try again.')
    } finally { setSaving(false) }
  }

  const parent = projects.find((item) => item.id === project)
  return <WorkspaceLayout role="PROJECT_MANAGER" title="Activity assignment" backTo={`/project-manager/projects/${project}`} backLabel="Back to project" navItems={managerNavigation(projects)}>
    <div className="workspace-content manager-projects-page">
      {loading ? <p>Loading activity…</p> : !activity ? <p role="alert">{error || 'Activity not found.'}</p> : <>
        <section className="workspace-hero"><div><p className="manager-context">{parent?.name || 'Project'} / {activity.number}</p><h1>{activity.name}</h1><p>{activity.status.replaceAll('_', ' ').toLowerCase()}</p></div></section>
        <section className="profile-card manager-activity-summary"><h2>Activity details</h2><div className="manager-summary-grid"><div><span>Number</span><strong>{activity.number}</strong></div><div><span>Planned dates</span><strong><CalendarDays size={16} aria-hidden="true" />{activity.startDate && activity.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Not set'}</strong></div><div><span>Responsible translator</span><strong>{activity.responsibleTranslatorName || 'Not assigned'}</strong></div></div></section>
        {activity.status === 'DRAFT' && <section className="profile-card manager-create manager-assignment"><div className="manager-create__heading"><UserRoundCheck size={22} aria-hidden="true" /><div><h2>Assign responsible translator</h2><p>Choose one active translator. An activity can have only one responsible person.</p></div></div><div className="manager-create__fields"><label>Translator<select onChange={(event) => setTranslatorId(event.target.value)} value={translatorId}><option value="">Choose a translator</option>{translators.map((person) => <option disabled={person.activeResponsibleCount >= 5} key={person.id} value={person.id}>{person.name} · {person.activeResponsibleCount}/5 active</option>)}</select></label><button className="button button--primary" disabled={!translatorId || saving} onClick={() => void assign()} type="button">{saving ? 'Assigning…' : 'Assign translator'}</button></div><p className="manager-assignment__hint">The assignment becomes active immediately. Translators with five active responsible activities cannot be selected.</p></section>}
        {message && <p className="manager-message" role="status">{message}</p>}
        {error && <p className="manager-form-error" role="alert">{error}</p>}
      </>}
    </div>
  </WorkspaceLayout>
}
