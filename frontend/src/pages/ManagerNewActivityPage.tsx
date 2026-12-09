import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Plus, RefreshCw } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { FilterField } from '../components/FilterBar'
import { managerNavigation, useManagerProject } from '../components/ManagerNavigation'
import { ManagerTeamPicker } from '../components/ManagerTeamPicker'
import { PageTemplate } from '../components/PageTemplate'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { ApiError, projectManagerApi, type ManagerTranslatorOption } from '../lib/api'
import { projectSections } from './ManagerProjectActivitiesPage'

type ActivityField = 'number' | 'name' | 'startDate' | 'dueDate'
const fieldIds: Record<ActivityField, string> = {
  number: 'activity-number', name: 'activity-name', startDate: 'activity-start-date', dueDate: 'activity-due-date',
}

export function ManagerNewActivityPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const navigate = useNavigate()
  const { project, loading, error, reload } = useManagerProject(id)
  const [translators, setTranslators] = useState<ManagerTranslatorOption[]>([])
  const [teamError, setTeamError] = useState('')
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [responsibleId, setResponsibleId] = useState('')
  const [assistantIds, setAssistantIds] = useState<number[]>([])
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ActivityField, string>>>({})
  const [validationStarted, setValidationStarted] = useState(false)
  const [saving, setSaving] = useState(false)
  const hasDraft = Boolean(number.trim() || name.trim() || startDate || dueDate || responsibleId || assistantIds.length)
  useUnsavedChanges(hasDraft && !saving)

  useEffect(() => {
    void projectManagerApi.translators().then(setTranslators)
      .catch(() => setTeamError('Translator list could not be loaded. You can still save a draft.'))
  }, [])

  const validate = (values = { number, name, startDate, dueDate }) => {
    const errors: Partial<Record<ActivityField, string>> = {}
    if (!values.number.trim()) errors.number = 'Enter an activity number.'
    if (!values.name.trim()) errors.name = 'Enter an activity name.'
    if (!values.startDate) errors.startDate = 'Choose a start date.'
    if (!values.dueDate) errors.dueDate = 'Choose a due date.'
    else if (values.startDate && values.dueDate < values.startDate) errors.dueDate = 'Due date must be on or after the start date.'
    return errors
  }

  const updateField = (field: ActivityField, value: string) => {
    const values = { number, name, startDate, dueDate, [field]: value }
    if (validationStarted) setFieldErrors(validate(values))
    ;({ number: setNumber, name: setName, startDate: setStartDate, dueDate: setDueDate })[field](value)
  }

  const focusFirstError = (errors: Partial<Record<ActivityField, string>>) => {
    const first = (Object.keys(fieldIds) as ActivityField[]).find((field) => errors[field])
    if (first) document.getElementById(fieldIds[first])?.focus()
  }

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    setValidationStarted(true)
    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length) { focusFirstError(errors); return }
    setSaving(true)
    try {
      const activity = await projectManagerApi.createActivity(id, {
        number: number.trim(),
        name: name.trim(),
        startDate,
        dueDate,
        responsibleTranslatorId: responsibleId ? Number(responsibleId) : null,
        assistantTranslatorIds: assistantIds,
      })
      await reload()
      navigate(`/project-manager/projects/${id}`, { state: { createdActivityNumber: activity.number } })
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Activity could not be created. Try again.'
      if (/activity with this number already exists/i.test(message)) {
        const errors = { number: 'This activity number is already in use.' }
        setFieldErrors(errors)
        focusFirstError(errors)
      } else setFormError(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspaceLayout navItems={managerNavigation()} role="PROJECT_MANAGER" title="Project details">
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
          <form className="activity-section-card activity-create-form" noValidate onSubmit={(event) => void create(event)}>
            <div className="section-heading-v2">
              <div>
                <h2>Activity details</h2>
                <p>Planned dates are not daily work records. A past start date is allowed; the due date must be on or after it.</p>
              </div>
            </div>
            <div className="filter-bar__grid activity-create-fields">
              <FilterField htmlFor="activity-number" label="Activity number">
                <input aria-label="Activity number" aria-describedby={fieldErrors.number ? 'activity-number-error' : undefined} aria-invalid={Boolean(fieldErrors.number)} id="activity-number" maxLength={40} onChange={(event) => updateField('number', event.target.value)} placeholder="e.g. EL-2026-003" value={number} />
                {fieldErrors.number && <small className="field-error" id="activity-number-error">{fieldErrors.number}</small>}
              </FilterField>
              <FilterField htmlFor="activity-name" label="Activity name">
                <input aria-label="Activity name" aria-describedby={fieldErrors.name ? 'activity-name-error' : undefined} aria-invalid={Boolean(fieldErrors.name)} id="activity-name" maxLength={220} onChange={(event) => updateField('name', event.target.value)} placeholder="Document or task name" value={name} />
                {fieldErrors.name && <small className="field-error" id="activity-name-error">{fieldErrors.name}</small>}
              </FilterField>
              <FilterField htmlFor="activity-start-date" label="Start date">
                <input aria-label="Start date" aria-describedby={fieldErrors.startDate ? 'activity-start-date-error' : undefined} aria-invalid={Boolean(fieldErrors.startDate)} id="activity-start-date" onChange={(event) => updateField('startDate', event.target.value)} type="date" value={startDate} />
                {fieldErrors.startDate && <small className="field-error" id="activity-start-date-error">{fieldErrors.startDate}</small>}
              </FilterField>
              <FilterField htmlFor="activity-due-date" label="Due date">
                <input aria-label="Due date" aria-describedby={fieldErrors.dueDate ? 'activity-due-date-error' : undefined} aria-invalid={Boolean(fieldErrors.dueDate)} id="activity-due-date" onChange={(event) => updateField('dueDate', event.target.value)} type="date" value={dueDate} />
                {fieldErrors.dueDate && <small className="field-error" id="activity-due-date-error">{fieldErrors.dueDate}</small>}
              </FilterField>
            </div>
            <p className="field-hint">Dates use your browser’s format. Example: 2026-12-31 (year-month-day). Volume is always measured in pages.</p>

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
