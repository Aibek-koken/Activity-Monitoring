import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, Pencil, Search, UserRoundCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ManagerTeamPicker } from '../components/ManagerTeamPicker'
import { PageTemplate } from '../components/PageTemplate'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate } from '../lib/activity-format'
import { ApiError, projectManagerApi, type ManagerActivity, type ManagerTranslatorOption, type VolumeUnit } from '../lib/api'

export function ManagerActivityDetailPage() {
  const { projectId, activityId } = useParams()
  const project = Number(projectId)
  const activityKey = Number(activityId)
  const { projects, reload } = useManagerProjects()
  const { notify, flash } = useMutationFeedback()
  const [activity, setActivity] = useState<ManagerActivity | null>(null)
  const [translators, setTranslators] = useState<ManagerTranslatorOption[]>([])
  const [responsibleId, setResponsibleId] = useState('')
  const [assistantIds, setAssistantIds] = useState<number[]>([])
  const [newAssistantId, setNewAssistantId] = useState('')
  const [assistantQuery, setAssistantQuery] = useState('')
  const [removeCandidate, setRemoveCandidate] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [editNumber, setEditNumber] = useState('')
  const [editName, setEditName] = useState('')
  const [editStart, setEditStart] = useState('')
  const [editDue, setEditDue] = useState('')
  const [editVolumeUnit, setEditVolumeUnit] = useState<VolumeUnit>('PAGES')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const hasDetailDraft = Boolean(activity && editing && (
    editNumber !== activity.number
    || editName !== activity.name
    || editStart !== (activity.startDate || '')
    || editDue !== (activity.dueDate || '')
    || editVolumeUnit !== activity.volumeUnit
  ))
  const hasTeamDraft = Boolean(activity?.status === 'DRAFT' && (responsibleId || assistantIds.length > 0))
  useUnsavedChanges(hasDetailDraft || hasTeamDraft)

  useEffect(() => {
    setLoading(true)
    setError('')
    setActivity(null)
    void Promise.all([projectManagerApi.activity(project, activityKey), projectManagerApi.translators()])
      .then(([item, people]) => {
        setActivity(item)
        setTranslators(people)
        setEditNumber(item.number)
        setEditName(item.name)
        setEditStart(item.startDate || '')
        setEditDue(item.dueDate || '')
        setEditVolumeUnit(item.volumeUnit)
      })
      .catch((caught) => setError(caught instanceof ApiError && caught.status === 404 ? 'Activity not found in your projects.' : 'Activity could not be loaded.'))
      .finally(() => setLoading(false))
  }, [project, activityKey])

  const refreshTeamOptions = async () => {
    setTranslators(await projectManagerApi.translators())
    await reload()
  }

  const assignTeam = async () => {
    if (!responsibleId) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const updated = await projectManagerApi.assignInitialTeam(project, activityKey, Number(responsibleId), assistantIds)
      setActivity(updated)
      setMessage('Translation team assigned. The activity is now active.')
      notify({ message: `Team assigned · ${updated.number} · ${updated.responsibleTranslatorName ?? 'responsible translator'}`, tone: 'success' })
      flash('activity-team', 'Assigned')
      await refreshTeamOptions()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Team could not be assigned. Try again.')
    } finally { setSaving(false) }
  }

  const saveDetails = async (event: FormEvent) => {
    event.preventDefault()
    if (!activity) return
    setError('')
    setMessage('')
    if (!editNumber.trim() || !editName.trim()) { setError('Enter the activity number and name.'); return }
    if (Boolean(editStart) !== Boolean(editDue) || (editStart && editStart > editDue)) {
      setError('Enter both planned dates, with the due date on or after the start date.'); return
    }
    setSaving(true)
    try {
      const updated = await projectManagerApi.updateActivity(project, activityKey, {
        number: editNumber.trim(), name: editName.trim(), startDate: editStart || null, dueDate: editDue || null,
        volumeUnit: editVolumeUnit,
      })
      const previous = {
        number: activity.number,
        name: activity.name,
        startDate: activity.startDate,
        dueDate: activity.dueDate,
        volumeUnit: activity.volumeUnit,
      }
      setActivity(updated)
      setEditing(false)
      setMessage('Activity details updated.')
      notify({
        message: `Activity updated · ${updated.number} · ${updated.name}`,
        tone: 'success',
        undo: {
          mode: 'inverse',
          run: async () => {
            await projectManagerApi.updateActivity(project, activityKey, previous)
            await reload()
          },
          revertedMessage: `Activity restored to ${previous.number} · ${previous.name}`,
        },
      })
      flash('activity-identity', 'Updated')
      await reload()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Activity could not be updated. Try again.')
    } finally { setSaving(false) }
  }

  const addAssistant = async () => {
    if (!newAssistantId) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const updated = await projectManagerApi.addAssistant(project, activityKey, Number(newAssistantId))
      const added = updated.assistantTranslators?.find((person) => String(person.id) === newAssistantId)
      setActivity(updated)
      setNewAssistantId('')
      setMessage('Supporting translator added.')
      notify({ message: `Supporting translator added · ${updated.number} · ${added?.name ?? 'Translator'}`, tone: 'success' })
      flash('activity-team', 'Assigned')
      await refreshTeamOptions()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Supporting translator could not be added.')
    } finally { setSaving(false) }
  }

  const removeAssistant = async (translatorId: number) => {
    if (!activity) return
    const previous = activity
    const assistant = activity.assistantTranslators?.find((person) => person.id === translatorId)
    setActivity({
      ...activity,
      assistantTranslators: activity.assistantTranslators?.filter((person) => person.id !== translatorId) ?? [],
    })
    setRemoveCandidate(null)
    setError('')
    setMessage('Supporting translator removed.')
    notify({
      message: `Removed ${assistant?.name ?? 'supporting translator'} · ${activity.number}`,
      tone: 'success',
      undo: {
        mode: 'deferred',
        commit: async () => {
          await projectManagerApi.removeAssistant(project, activityKey, translatorId)
          await refreshTeamOptions()
        },
        restore: () => {
          setActivity(previous)
          setMessage('Supporting translator restored.')
          flash('activity-team', 'Restored')
        },
        restoredMessage: `Restored ${assistant?.name ?? 'supporting translator'} · ${activity.number}`,
      },
    })
  }

  const parent = projects.find((item) => item.id === project)
  const canEdit = activity && ['DRAFT', 'ASSIGNED', 'IN_PROGRESS'].includes(activity.status)
  const canChangeTeam = activity && ['ASSIGNED', 'IN_PROGRESS'].includes(activity.status)
  const availableAssistants = translators.filter((person) => person.id !== activity?.responsibleTranslatorId
    && !activity?.assistantTranslators?.some((assistant) => assistant.id === person.id))
  const filteredAssistants = assistantQuery.trim()
    ? availableAssistants.filter((person) => person.name.toLowerCase().includes(assistantQuery.trim().toLowerCase()))
    : availableAssistants

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Edit activity" navItems={managerNavigation(projects)}>
    <PageTemplate
      backLabel={activity?.number ?? 'Activity'}
      backTo={`/project-manager/projects/${project}/activities/${activityKey}`}
      breadcrumb={[
        { label: 'Projects', to: '/project-manager/projects' },
        { label: parent?.name ?? 'Project', to: `/project-manager/projects/${project}` },
        { label: activity?.number ?? 'Activity', to: `/project-manager/projects/${project}/activities/${activityKey}` },
        { label: 'Edit activity' },
      ]}
      description="Edit details or manage the translation team. Progress, estimates and staffing are on the activity page."
      title={activity ? `${activity.name} — Edit activity` : 'Edit activity'}
    >
      {loading ? <p>Loading activity…</p> : !activity ? <p role="alert">{error || 'Activity not found.'}</p> : <>
        <section className="workspace-hero manager-project-heading"><div><p className="manager-context">{parent?.name || 'Project'} / {activity.number}</p><h2>{activity.name}</h2><p>{activity.status.replaceAll('_', ' ').toLowerCase()}</p></div>{canEdit && <button className="button button--secondary" onClick={() => { setEditing((value) => !value); setError(''); setEditNumber(activity.number); setEditName(activity.name); setEditStart(activity.startDate || ''); setEditDue(activity.dueDate || ''); setEditVolumeUnit(activity.volumeUnit) }} type="button"><Pencil size={16} aria-hidden="true" />{editing ? 'Cancel editing' : 'Edit activity'}</button>}</section>
        {editing && <form className="profile-card manager-create manager-edit-panel" onSubmit={(event) => void saveDetails(event)}><h2>Edit activity details</h2><div className="manager-create__grid"><label>Activity number<input maxLength={40} onChange={(event) => setEditNumber(event.target.value)} value={editNumber} /></label><label>Activity name<input maxLength={220} onChange={(event) => setEditName(event.target.value)} value={editName} /></label><label>Start date<input onChange={(event) => setEditStart(event.target.value)} type="date" value={editStart} /></label><label>Due date<input min={editStart || undefined} onChange={(event) => setEditDue(event.target.value)} type="date" value={editDue} /></label><label>Volume unit<select onChange={(event) => setEditVolumeUnit(event.target.value as VolumeUnit)} value={editVolumeUnit}><option value="PAGES">Pages</option><option value="WORDS">Words</option><option value="CHARACTERS">Characters</option><option value="LINES">Lines</option></select></label></div><p className="manager-field-hint">Planned dates can include past days. They do not change daily work records. Example date: 2026-12-31 (year-month-day).</p><button className="button button--primary" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save activity'}</button></form>}
        <section className="profile-card manager-activity-summary" id="activity-identity"><h2>Activity details</h2><div className="manager-summary-grid"><div><span>Number</span><strong>{activity.number}</strong></div><div><span>Planned dates</span><strong><CalendarDays size={16} aria-hidden="true" />{activity.startDate && activity.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Not set'}</strong></div><div><span>Responsible translator</span><strong>{activity.responsibleTranslatorName || 'Not assigned'}</strong></div><div><span>Volume unit</span><strong>{activity.volumeUnitLabel || activity.volumeUnit.toLowerCase()}</strong></div><div><span>Chief Editor</span><strong>{parent?.responsibleChiefEditorName || 'Not assigned'}</strong></div></div></section>
        <section className="profile-card manager-create manager-team-card" id="activity-team"><div className="manager-create__heading"><UserRoundCheck size={22} aria-hidden="true" /><div><h2>Translation team</h2><p>{activity.status === 'DRAFT' ? 'Assign one responsible translator and optional support to start work.' : 'The responsible translator owns this activity; supporting translators can also record work.'}</p></div></div>
          {activity.status === 'DRAFT' ? <><ManagerTeamPicker assistantIds={assistantIds} onAssistantChange={setAssistantIds} onResponsibleChange={setResponsibleId} responsibleId={responsibleId} translators={translators} /><button className="button button--primary" disabled={!responsibleId || saving} onClick={() => void assignTeam()} type="button">{saving ? 'Assigning…' : 'Assign team'}</button></> : <>
            <div className="manager-team-roster"><div><strong>Responsible</strong><span>{activity.responsibleTranslatorName || 'Not assigned'}</span></div><div><strong>Supporting translators</strong>{activity.assistantTranslators?.length ? <ul>{activity.assistantTranslators.map((assistant) => <li key={assistant.id}><span>{assistant.name}</span>{canChangeTeam && (removeCandidate === assistant.id ? <span className="manager-team-actions"><button className="button button--secondary button--compact" disabled={saving} onClick={() => void removeAssistant(assistant.id)} type="button">Confirm remove</button><button className="button button--secondary button--compact" onClick={() => setRemoveCandidate(null)} type="button">Keep</button></span> : <button className="manager-text-button" onClick={() => setRemoveCandidate(assistant.id)} type="button">Remove</button>)}</li>)}</ul> : <span>None yet</span>}</div></div>
            {canChangeTeam && <div className="manager-create__fields"><label>Find translator<span className="filter-search"><Search aria-hidden="true" size={16} /><input onChange={(event) => setAssistantQuery(event.target.value)} placeholder="Search by name" type="search" value={assistantQuery} /></span></label><label>Add supporting translator<select onChange={(event) => setNewAssistantId(event.target.value)} value={newAssistantId}><option value="">Choose a translator</option>{filteredAssistants.map((person) => <option disabled={person.activeAssistantCount >= 10} key={person.id} value={person.id}>{person.name} · {person.activeAssistantCount}/10 assisting</option>)}</select>{assistantQuery && filteredAssistants.length === 0 && <small className="field-hint">No translator matches “{assistantQuery.trim()}”.</small>}</label><button className="button button--secondary" disabled={!newAssistantId || saving} onClick={() => void addAssistant()} type="button">Add assistant</button></div>}
            {canChangeTeam && <p className="manager-field-hint">To change the responsible translator, use <Link to={`/project-manager/staffing?activity=${activityKey}`}>Staffing</Link>. An assistant with recorded work cannot be removed.</p>}
          </>}
        </section>
        {message && <p className="manager-message" role="status">{message}</p>}
        {error && <p className="manager-form-error" role="alert">{error}</p>}
      </>}
    </PageTemplate>
  </WorkspaceLayout>
}
