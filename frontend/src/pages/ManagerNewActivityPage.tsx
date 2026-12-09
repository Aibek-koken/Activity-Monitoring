import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Plus, RefreshCw } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { FilterField } from '../components/FilterBar'
import { managerNavigation, useManagerProject, useManagerProjects } from '../components/ManagerNavigation'
import { ManagerTeamPicker } from '../components/ManagerTeamPicker'
import { PageTemplate } from '../components/PageTemplate'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { ApiError, projectManagerApi, type ManagerTranslatorOption, type VolumeUnit } from '../lib/api'
import { projectSections } from './ManagerProjectActivitiesPage'

export function ManagerNewActivityPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const navigate = useNavigate()
  const { projects, reload: reloadProjects } = useManagerProjects()
  const { project, loading, error, reload } = useManagerProject(id)
  const [translators, setTranslators] = useState<ManagerTranslatorOption[]>([])
  const [teamError, setTeamError] = useState('')
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>('PAGES')
  const [responsibleId, setResponsibleId] = useState('')
  const [assistantIds, setAssistantIds] = useState<number[]>([])
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const hasDraft = Boolean(number.trim() || name.trim() || startDate || dueDate || responsibleId || assistantIds.length)
  useUnsavedChanges(hasDraft && !saving)

  useEffect(() => {
    void projectManagerApi.translators().then(setTranslators)
      .catch(() => setTeamError('Translator list could not be loaded. You can still save a draft.'))
  }, [])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!number.trim() || !name.trim() || !startDate || !dueDate) { setFormError('Complete every activity field.'); return }
    if (startDate > dueDate) { setFormError('Due date must be on or after the start date.'); return }
    setSaving(true)
    try {
      const activity = await projectManagerApi.createActivity(id, {
        number: number.trim(),
        name: name.trim(),
        startDate,
        dueDate,
        responsibleTranslatorId: responsibleId ? Number(responsibleId) : null,
        assistantTranslatorIds: assistantIds,
        volumeUnit,
      })
      await Promise.all([reload(), reloadProjects()])
      navigate(`/project-manager/projects/${id}`, { state: { createdActivityNumber: activity.number } })
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Activity could not be created. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspaceLayout navItems={managerNavigation(projects)} role="PROJECT_MANAGER" title="Project details">
      <PageTemplate
        backLabel="Activities"
        backTo={`/project-manager/projects/${id}`}
        breadcrumb={[
          { label: 'Projects', to: '/project-manager/projects' },
          { label: project?.name ?? 'Project', to: `/project-manager/projects/${id}` },
          { label: 'New activity' },
        ]}
        description="Create the activity and assign its team in one step. Save a draft if the team is not ready."
        sectionNav={project ? projectSections(id) : undefined}
        title={project ? `${project.name} — New activity` : 'New activity'}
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
          <form className="activity-section-card" onSubmit={(event) => void create(event)}>
            <div className="section-heading-v2">
              <div>
                <h2>Activity details</h2>
                <p>Planned dates are not daily work records. A past start date is allowed; the due date must be on or after it.</p>
              </div>
            </div>
            <div className="filter-bar__grid">
              <FilterField htmlFor="activity-number" label="Activity number">
                <input id="activity-number" maxLength={40} onChange={(event) => setNumber(event.target.value)} placeholder="e.g. EL-2026-003" value={number} />
              </FilterField>
              <FilterField htmlFor="activity-name" label="Activity name">
                <input id="activity-name" maxLength={220} onChange={(event) => setName(event.target.value)} placeholder="Document or task name" value={name} />
              </FilterField>
              <FilterField htmlFor="activity-start-date" label="Start date">
                <input id="activity-start-date" onChange={(event) => setStartDate(event.target.value)} type="date" value={startDate} />
              </FilterField>
              <FilterField htmlFor="activity-due-date" label="Due date">
                <input id="activity-due-date" min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} type="date" value={dueDate} />
              </FilterField>
              <FilterField htmlFor="activity-volume-unit" label="Volume unit">
                <select id="activity-volume-unit" onChange={(event) => setVolumeUnit(event.target.value as VolumeUnit)} value={volumeUnit}>
                  <option value="PAGES">Pages</option>
                  <option value="WORDS">Words</option>
                  <option value="CHARACTERS">Characters</option>
                  <option value="LINES">Lines</option>
                </select>
              </FilterField>
            </div>
            <p className="field-hint">Dates use your browser’s format. Example: 2026-12-31 (year-month-day). The volume unit is fixed for all estimates and records in this activity.</p>

            <ManagerTeamPicker
              assistantIds={assistantIds}
              onAssistantChange={setAssistantIds}
              onResponsibleChange={setResponsibleId}
              responsibleId={responsibleId}
              translators={translators}
            />
            {teamError && <p className="field-hint" role="status">{teamError}</p>}
            {formError && <p className="form-alert" role="alert">{formError}</p>}
            <button className="button button--primary" data-primary-action="true" disabled={saving} type="submit">
              <Plus size={17} aria-hidden="true" />
              {saving ? 'Creating…' : responsibleId ? 'Create and assign' : 'Save draft activity'}
            </button>
          </form>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
