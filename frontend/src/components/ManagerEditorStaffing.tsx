import { useEffect, useState } from 'react'
import { ApiError, projectManagerApi, type ManagerChiefEditorOption, type ManagerProject } from '../lib/api'

interface ManagerEditorStaffingProps {
  projects: ManagerProject[]
  editors: ManagerChiefEditorOption[]
  onSaved: () => void | Promise<void>
}

export function ManagerEditorStaffing({ projects, editors, onSaved }: ManagerEditorStaffingProps) {
  if (projects.length === 0) {
    return <p className="manager-empty">Create a project first, then assign the Chief Editor who will check its submissions.</p>
  }
  return <div className="manager-editor-rows">
    {projects.map((project) => <ProjectEditorRow editors={editors} key={project.id} onSaved={onSaved} project={project} />)}
  </div>
}

function ProjectEditorRow({ project, editors, onSaved }: {
  project: ManagerProject
  editors: ManagerChiefEditorOption[]
  onSaved: () => void | Promise<void>
}) {
  const initialResponsible = project.responsibleChiefEditorId ? String(project.responsibleChiefEditorId) : ''
  const initialAdditional = (project.additionalChiefEditors ?? []).map((editor) => editor.id)
  const additionalKey = initialAdditional.join(',')
  const [responsibleId, setResponsibleId] = useState(initialResponsible)
  const [additionalIds, setAdditionalIds] = useState<number[]>(initialAdditional)
  const [newEditorId, setNewEditorId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    setResponsibleId(project.responsibleChiefEditorId ? String(project.responsibleChiefEditorId) : '')
    setAdditionalIds(project.additionalChiefEditors?.map((editor) => editor.id) ?? [])
  }, [project.id, project.responsibleChiefEditorId, additionalKey, project.additionalChiefEditors])

  const dirty = responsibleId !== initialResponsible || [...additionalIds].sort().join(',') !== initialAdditional.slice().sort().join(',')
  const availableEditors = editors.filter((editor) => String(editor.id) !== responsibleId
    && !additionalIds.includes(editor.id))

  const chooseResponsible = (value: string) => {
    setResponsibleId(value)
    setMessage('')
    setAdditionalIds((current) => current.filter((id) => String(id) !== value))
  }

  const addEditor = () => {
    if (!newEditorId) return
    setAdditionalIds((current) => [...current, Number(newEditorId)])
    setNewEditorId('')
    setMessage('')
  }

  const save = async () => {
    setSaving(true)
    setError('')
    setMessage('')
    try {
      await projectManagerApi.setProjectEditors(
        project.id,
        responsibleId ? Number(responsibleId) : null,
        additionalIds,
      )
      setMessage('Editorial team updated.')
      await onSaved()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The editorial team could not be saved. Try again.')
    } finally { setSaving(false) }
  }

  return <article className="manager-editor-row">
    <div className="manager-editor-row__project">
      <strong>{project.name}</strong>
      <small>{project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'}</small>
    </div>
    <label>Responsible Chief Editor
      <select onChange={(event) => chooseResponsible(event.target.value)} value={responsibleId}>
        <option value="">Not assigned</option>
        {editors.map((editor) => <option key={editor.id} value={editor.id}>{editor.name} · {editor.responsibleProjectCount} responsible</option>)}
      </select>
    </label>
    <div className="manager-editor-row__support">
      <span>Supporting editors</span>
      <div className="manager-editor-chips">
        {additionalIds.length === 0 && <small>None</small>}
        {additionalIds.map((id) => {
          const editor = editors.find((item) => item.id === id)
          return <span className="manager-editor-chip" key={id}>
            {editor?.name ?? `Editor #${id}`}
            <button aria-label={`Remove ${editor?.name ?? 'editor'} from ${project.name}`} onClick={() => { setAdditionalIds((current) => current.filter((value) => value !== id)); setMessage('') }} type="button">×</button>
          </span>
        })}
      </div>
      <div className="manager-editor-add">
        <select aria-label={`Add supporting editor to ${project.name}`} onChange={(event) => setNewEditorId(event.target.value)} value={newEditorId}>
          <option value="">Choose an editor</option>
          {availableEditors.map((editor) => <option key={editor.id} value={editor.id}>{editor.name} · {editor.openReviewCount} open reviews</option>)}
        </select>
        <button aria-label={`Add selected supporting editor to ${project.name}`} className="button button--secondary button--compact" disabled={!newEditorId} onClick={addEditor} type="button">Add</button>
      </div>
    </div>
    <div className="manager-editor-row__actions">
      <button aria-label={`Save editorial team for ${project.name}`} className="button button--primary button--compact" disabled={!dirty || saving} onClick={() => void save()} type="button">{saving ? 'Saving…' : 'Save team'}</button>
      {message && <small className="manager-message" role="status">{message}</small>}
      {error && <small className="manager-form-error" role="alert">{error}</small>}
    </div>
  </article>
}
