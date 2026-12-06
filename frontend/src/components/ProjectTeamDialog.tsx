import { useEffect, useState } from 'react'
import { AlertCircle, UserRoundPlus, UsersRound, X } from 'lucide-react'
import { ApiError, projectManagerApi, type ManagerActivity, type ManagerChiefEditorOption, type ManagerProject, type ManagerTranslatorOption } from '../lib/api'
import { ManagerEditorStaffing } from './ManagerEditorStaffing'

interface ProjectTeamDialogProps {
  project: ManagerProject
  activity?: ManagerActivity | null
  onClose: () => void
  onChanged?: () => void | Promise<void>
}

export function ProjectTeamDialog({ project, activity, onClose, onChanged }: ProjectTeamDialogProps) {
  const [editors, setEditors] = useState<ManagerChiefEditorOption[]>([])
  const [translators, setTranslators] = useState<ManagerTranslatorOption[]>([])
  const [currentActivity, setCurrentActivity] = useState<ManagerActivity | null>(activity ?? null)
  const [newAssistantId, setNewAssistantId] = useState('')
  const [removeCandidateId, setRemoveCandidateId] = useState<number | null>(null)
  const [newResponsibleId, setNewResponsibleId] = useState('')
  const [confirmResponsible, setConfirmResponsible] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => { setCurrentActivity(activity ?? null) }, [activity])

  useEffect(() => {
    let active = true
    setLoading(true)
    void Promise.all([projectManagerApi.chiefEditors(), projectManagerApi.translators()])
      .then(([editorList, translatorList]) => {
        if (!active) return
        setEditors(editorList)
        setTranslators(translatorList)
      })
      .catch(() => { if (active) setError('The team options could not be loaded. Close the dialog and retry.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !saving) onClose() }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose, saving])

  const refresh = async (message: string) => {
    setNotice(message)
    await onChanged?.()
    if (currentActivity) {
      try {
        setCurrentActivity(await projectManagerApi.activity(project.id, currentActivity.id))
      } catch {
        // The parent reload still reflects the assignment; keep the dialog usable.
      }
    }
  }

  const addAssistant = async () => {
    if (!currentActivity || !newAssistantId) return
    setSaving(true); setError(''); setNotice('')
    try {
      const updated = await projectManagerApi.addAssistant(project.id, currentActivity.id, Number(newAssistantId))
      setCurrentActivity(updated)
      setNewAssistantId('')
      await refresh('Supporting translator added.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The supporting translator could not be added.')
    } finally { setSaving(false) }
  }

  const removeAssistant = async (translatorId: number) => {
    if (!currentActivity) return
    setSaving(true); setError(''); setNotice('')
    try {
      const updated = await projectManagerApi.removeAssistant(project.id, currentActivity.id, translatorId)
      setCurrentActivity(updated)
      setRemoveCandidateId(null)
      await refresh('Supporting translator removed.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The supporting translator could not be removed.')
    } finally { setSaving(false) }
  }

  const replaceResponsible = async () => {
    if (!currentActivity || !newResponsibleId) return
    setSaving(true); setError(''); setNotice('')
    try {
      await projectManagerApi.replaceTranslator(currentActivity.id, Number(newResponsibleId))
      setNewResponsibleId('')
      setConfirmResponsible(false)
      await refresh('Responsible translator replaced. Existing work records were kept.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The responsible translator could not be replaced.')
    } finally { setSaving(false) }
  }

  const responsibleName = currentActivity?.responsibleTranslatorName ?? 'Not assigned'
  const assistantNames = currentActivity?.assistantTranslators ?? []
  const availableAssistants = translators.filter((person) => person.id !== currentActivity?.responsibleTranslatorId
    && !assistantNames.some((assistant) => assistant.id === person.id))
  const replacementChoices = translators.filter((person) => String(person.id) !== String(currentActivity?.responsibleTranslatorId))

  return (
    <div
      className="project-team-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}
    >
      <section aria-labelledby="project-team-title" aria-modal="true" className="project-team-dialog" role="dialog">
        <header className="project-team-dialog__head">
          <div>
            <p className="manager-context">{project.name}</p>
            <h2 id="project-team-title">Project team</h2>
            <p>Manage the editorial team{currentActivity ? ' and the translation team for this activity' : ''} without leaving the page.</p>
          </div>
          <button aria-label="Close project team" className="project-team-dialog__close" disabled={saving} onClick={onClose} type="button">
            <X aria-hidden="true" size={19} />
          </button>
        </header>

        {error && <div className="inline-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{error}</p></div>}
        {notice && <p className="manager-message" role="status">{notice}</p>}

        <section className="project-team-section" aria-labelledby="project-team-editors-title">
          <div className="section-heading-v2">
            <div>
              <h3 id="project-team-editors-title">Editorial team</h3>
              <p>The responsible Chief Editor receives final versions. Supporting editors can also take open reviews.</p>
            </div>
          </div>
          {loading ? <p role="status">Loading editors…</p> : editors.length === 0
            ? <p className="manager-empty">No Chief Editor accounts are available.</p>
            : <ManagerEditorStaffing editors={editors} onSaved={async () => { await refresh('Editorial team saved.') }} projects={[project]} />}
        </section>

        {currentActivity && (
          <section className="project-team-section" aria-labelledby="project-team-translators-title">
            <div className="section-heading-v2">
              <div>
                <h3 id="project-team-translators-title"><UsersRound aria-hidden="true" size={18} /> Translation team · {currentActivity.number}</h3>
                <p>{currentActivity.name}. One responsible translator and any supporting translators.</p>
              </div>
            </div>

            <div className="project-team-people">
              <article className="project-team-person">
                <span>Responsible translator</span>
                <strong>{responsibleName}</strong>
                {currentActivity.status === 'DRAFT'
                  ? <small>Assign the initial team from the activity page.</small>
                  : <div className="project-team-inline-form">
                      <label>Replace responsible translator
                        <select disabled={saving} onChange={(event) => { setNewResponsibleId(event.target.value); setConfirmResponsible(false) }} value={newResponsibleId}>
                          <option value="">Choose a translator</option>
                          {replacementChoices.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.activeResponsibleCount}/5 responsible</option>)}
                        </select>
                      </label>
                      {confirmResponsible ? (
                        <div className="project-team-confirm" role="group" aria-label="Confirm translator replacement">
                          <p>Replace {responsibleName} with {translators.find((person) => String(person.id) === newResponsibleId)?.name}? Existing work records are kept.</p>
                          <button className="button button--primary button--compact" disabled={saving} onClick={() => void replaceResponsible()} type="button">{saving ? 'Replacing…' : 'Confirm replacement'}</button>
                          <button className="button button--secondary button--compact" disabled={saving} onClick={() => setConfirmResponsible(false)} type="button">Cancel</button>
                        </div>
                      ) : (
                        <button className="button button--secondary button--compact" disabled={!newResponsibleId || saving} onClick={() => setConfirmResponsible(true)} type="button">Replace responsible translator</button>
                      )}
                    </div>}
              </article>

              <article className="project-team-person">
                <span>Supporting translators</span>
                {assistantNames.length === 0 ? <strong>None</strong> : (
                  <ul className="project-team-people__list">
                    {assistantNames.map((person) => (
                      <li key={person.id}>
                        <span>{person.name}</span>
                        {removeCandidateId === person.id ? (
                          <span className="project-team-inline-actions">
                            <button className="button button--secondary button--compact" disabled={saving} onClick={() => void removeAssistant(person.id)} type="button">Confirm remove</button>
                            <button className="button button--ghost button--compact" disabled={saving} onClick={() => setRemoveCandidateId(null)} type="button">Keep</button>
                          </span>
                        ) : (
                          <button className="button button--ghost button--compact" disabled={saving} onClick={() => setRemoveCandidateId(person.id)} type="button">Remove</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {availableAssistants.length > 0 && (
                  <div className="project-team-inline-form">
                    <label>Add supporting translator
                      <select disabled={saving} onChange={(event) => setNewAssistantId(event.target.value)} value={newAssistantId}>
                        <option value="">Choose a translator</option>
                        {availableAssistants.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.activeAssistantCount}/10 assisting</option>)}
                      </select>
                    </label>
                    <button className="button button--secondary button--compact" disabled={!newAssistantId || saving} onClick={() => void addAssistant()} type="button">
                      <UserRoundPlus aria-hidden="true" size={15} /> Add assistant
                    </button>
                  </div>
                )}
              </article>
            </div>
          </section>
        )}

        <footer className="project-team-dialog__footer">
          <p>Team changes are saved immediately. Translation records stay with the activity.</p>
          <button className="button button--primary" onClick={onClose} type="button">Done</button>
        </footer>
      </section>
    </div>
  )
}
