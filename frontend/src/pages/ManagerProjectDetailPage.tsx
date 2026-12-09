import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, ClipboardList, Pencil, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ManagerTeamPicker } from '../components/ManagerTeamPicker'
import { ProjectTeamDialog } from '../components/ProjectTeamDialog'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate } from '../lib/activity-format'
import { ApiError, projectManagerApi, type ManagerProject, type ManagerTranslatorOption, type VolumeUnit } from '../lib/api'

export function ManagerProjectDetailPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const navigate = useNavigate()
  const { projects, reload } = useManagerProjects()
  const [project, setProject] = useState<ManagerProject | null>(null)
  const [translators, setTranslators] = useState<ManagerTranslatorOption[]>([])
  const [teamError, setTeamError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingProject, setEditingProject] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectError, setProjectError] = useState('')
  const [projectMessage, setProjectMessage] = useState('')
  const [savingProject, setSavingProject] = useState(false)
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>('PAGES')
  const [responsibleId, setResponsibleId] = useState('')
  const [assistantIds, setAssistantIds] = useState<number[]>([])
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [teamDialogOpen, setTeamDialogOpen] = useState(false)
  useUnsavedChanges(Boolean(number.trim() || name.trim() || startDate || dueDate || responsibleId || assistantIds.length || volumeUnit !== 'PAGES'))

  useEffect(() => {
    setLoading(true)
    setError('')
    setProject(null)
    void projectManagerApi.project(id).then((item) => { setProject(item); setProjectName(item.name) })
      .catch((caught) => setError(caught instanceof ApiError && caught.status === 404 ? 'Project not found in your workspace.' : 'Project could not be loaded.'))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    void projectManagerApi.translators().then(setTranslators)
      .catch(() => setTeamError('Translator list could not be loaded. You can still save a draft.'))
  }, [])

  const saveProject = async (event: FormEvent) => {
    event.preventDefault()
    setProjectError('')
    setProjectMessage('')
    if (!projectName.trim()) { setProjectError('Enter a project name.'); return }
    setSavingProject(true)
    try {
      const updated = await projectManagerApi.updateProject(id, projectName.trim())
      setProject(updated)
      setProjectName(updated.name)
      setEditingProject(false)
      setProjectMessage('Project name updated.')
      await reload()
    } catch (caught) {
      setProjectError(caught instanceof ApiError ? caught.message : 'Project could not be updated. Try again.')
    } finally { setSavingProject(false) }
  }

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!number.trim() || !name.trim() || !startDate || !dueDate) { setFormError('Complete every activity field.'); return }
    if (startDate > dueDate) { setFormError('Due date must be on or after the start date.'); return }
    setSaving(true)
    try {
      const activity = await projectManagerApi.createActivity(id, {
        number: number.trim(), name: name.trim(), startDate, dueDate,
        responsibleTranslatorId: responsibleId ? Number(responsibleId) : null,
        assistantTranslatorIds: assistantIds,
        volumeUnit,
      })
      await reload()
      navigate(`/project-manager/projects/${id}/activities/${activity.id}`)
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Activity could not be created. Try again.')
    } finally { setSaving(false) }
  }

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Project details" backTo="/project-manager/projects" backLabel={project?.name ?? 'Projects'} navItems={managerNavigation(projects)}>
    <div className="workspace-content manager-projects-page">
      {loading ? <p>Loading project…</p> : error || !project ? <p role="alert">{error || 'Project not found.'}</p> : <>
        <section className="workspace-hero manager-project-heading"><div><h1>{project.name}</h1><p>Created {formatDate(project.createdDate)} · {project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'}</p></div><button className="button button--secondary" onClick={() => { setEditingProject((value) => !value); setProjectError(''); setProjectMessage(''); setProjectName(project.name) }} type="button"><Pencil size={16} aria-hidden="true" />{editingProject ? 'Cancel editing' : 'Edit project'}</button></section>
        {editingProject && <form className="profile-card manager-create manager-edit-panel" onSubmit={(event) => void saveProject(event)}><h2>Edit project name</h2><div className="manager-create__fields"><label>Project name<input maxLength={180} onChange={(event) => setProjectName(event.target.value)} value={projectName} /></label><button className="button button--primary" disabled={savingProject} type="submit">{savingProject ? 'Saving…' : 'Save project'}</button></div>{projectError && <p className="manager-form-error" role="alert">{projectError}</p>}</form>}
        {projectMessage && <p className="manager-message" role="status">{projectMessage}</p>}
        <section className="profile-card manager-activity-summary" aria-labelledby="editorial-team-title">
          <div className="manager-create__heading"><div><h2 id="editorial-team-title">Editorial team</h2><p>The responsible Chief Editor receives final versions for checking.</p></div></div>
          <div className="manager-summary-grid">
            <div><span>Responsible Chief Editor</span><strong>{project.responsibleChiefEditorName || 'Not assigned'}</strong></div>
            <div><span>Supporting editors</span><strong>{project.additionalChiefEditors?.length ? project.additionalChiefEditors.map((editor) => editor.name).join(', ') : 'None'}</strong></div>
            <div><span>Final checks</span><strong>{project.responsibleChiefEditorName ? 'Ready for submission' : 'Assign before submission'}</strong></div>
          </div>
          <button className="button button--secondary manager-editorial-team__link" onClick={() => setTeamDialogOpen(true)} type="button">Manage project team</button>
        </section>
        <form className="profile-card manager-create" onSubmit={(event) => void create(event)}>
          <div className="manager-create__heading"><ClipboardList size={22} aria-hidden="true" /><div><h2>New activity</h2><p>Add the details and team now, or save a draft to assign people later.</p></div></div>
          <div className="manager-create__grid"><label>Activity number<input maxLength={40} onChange={(event) => setNumber(event.target.value)} placeholder="e.g. EL-2026-003" value={number} /></label><label>Activity name<input maxLength={220} onChange={(event) => setName(event.target.value)} placeholder="Document or task name" value={name} /></label><label>Start date<input onChange={(event) => setStartDate(event.target.value)} type="date" value={startDate} /></label><label>Due date<input min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} type="date" value={dueDate} /></label><label>Volume unit<select onChange={(event) => setVolumeUnit(event.target.value as VolumeUnit)} value={volumeUnit}><option value="PAGES">Pages</option><option value="WORDS">Words</option><option value="CHARACTERS">Characters</option><option value="LINES">Lines</option></select></label></div>
          <p className="manager-field-hint">These are planned dates, not daily work records. A past start date is allowed for work that began earlier; the due date must be on or after it.</p>
          <ManagerTeamPicker assistantIds={assistantIds} onAssistantChange={setAssistantIds} onResponsibleChange={setResponsibleId} responsibleId={responsibleId} translators={translators} />
          {teamError && <p className="manager-field-hint" role="status">{teamError}</p>}
          <button className="button button--primary" disabled={saving} type="submit"><Plus size={17} aria-hidden="true" />{saving ? 'Creating…' : responsibleId ? 'Create and assign' : 'Save draft activity'}</button>
          {formError && <p className="manager-form-error" role="alert">{formError}</p>}
        </form>
        <section className="profile-card manager-project-list"><div className="manager-list-head"><div><h2>Activities</h2><p>Open an activity to see its assignment.</p></div></div>
          {project.activities.length === 0 ? <p className="manager-empty">No activities yet. Create one above to start this project.</p> : <div className="manager-project-rows">{project.activities.map((activity) => <Link className="manager-project-row" key={activity.id} to={`/project-manager/projects/${id}/activities/${activity.id}`}><span className="manager-project-row__icon"><ClipboardList size={19} aria-hidden="true" /></span><span><strong>{activity.number} · {activity.name}</strong><small>{activity.responsibleTranslatorName || 'No responsible translator yet'}{activity.assistantTranslators?.length ? ` · ${activity.assistantTranslators.length} supporting` : ''}</small></span><span className="manager-project-row__status">{activity.status.replaceAll('_', ' ').toLowerCase()}</span><ArrowRight size={18} aria-hidden="true" /></Link>)}</div>}
        </section>
        {teamDialogOpen && project && (
          <ProjectTeamDialog
            onChanged={async () => {
              const updated = await projectManagerApi.project(id)
              setProject(updated)
              await reload()
            }}
            onClose={() => setTeamDialogOpen(false)}
            project={project}
          />
        )}
      </>}
    </div>
  </WorkspaceLayout>
}
