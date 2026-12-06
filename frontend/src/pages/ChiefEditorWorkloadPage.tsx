import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Gauge, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { chiefEditorNavigation } from '../components/ChiefEditorNavigation'
import { useMutationFeedback } from '../components/Feedback'
import { PageTemplate } from '../components/PageTemplate'
import { NoDataPanel, SummaryStrip } from '../components/Presentation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatCheckingTime, toNumberOrNull } from '../lib/activity-format'
import { ApiError, chiefEditorApi } from '../lib/api'
import type { AssignedProject, ReviewWorkload } from '../types/review'

export function ChiefEditorWorkloadPage() {
  const navigate = useNavigate()
  const { notify, flash } = useMutationFeedback()
  const [projects, setProjects] = useState<AssignedProject[]>([])
  const [workload, setWorkload] = useState<ReviewWorkload | null>(null)
  const [availabilityInput, setAvailabilityInput] = useState('')
  const [savedAvailability, setSavedAvailability] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [projectResult, workloadResult, availabilityResult] = await Promise.all([
        chiefEditorApi.projects(),
        chiefEditorApi.workload(),
        chiefEditorApi.availability(),
      ])
      setProjects(projectResult.projects)
      setWorkload(workloadResult)
      setAvailabilityInput(availabilityResult.weeklyHours == null ? '' : String(availabilityResult.weeklyHours))
      setSavedAvailability(toNumberOrNull(availabilityResult.weeklyHours))
    } catch {
      setError('Workload could not be loaded. Check the API connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const saveAvailability = async (event: FormEvent) => {
    event.preventDefault()
    const value = Number(availabilityInput)
    if (!/^\d+(\.\d{1,2})?$/.test(availabilityInput) || !Number.isFinite(value) || value < 0.5 || value > 168) {
      setFieldError('Enter between 0.5 and 168 hours.')
      return
    }
    setSaving(true)
    setFieldError(null)
    const previous = savedAvailability
    try {
      const saved = await chiefEditorApi.saveAvailability(value)
      setSavedAvailability(toNumberOrNull(saved.weeklyHours))
      const refreshed = await chiefEditorApi.workload()
      setWorkload(refreshed)
      notify({
        message: `Weekly availability saved · ${formatCheckingTime(value)} per week`,
        tone: 'success',
        undo: previous == null ? undefined : {
          mode: 'inverse',
          run: async () => {
            await chiefEditorApi.saveAvailability(previous)
            await load()
          },
          revertedMessage: `Weekly availability restored to ${formatCheckingTime(previous)}`,
        },
      })
      flash('workload-summary', 'Updated')
    } catch (caught) {
      setFieldError(caught instanceof ApiError ? caught.message : 'Weekly availability could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const knownHours = toNumberOrNull(workload?.knownExpectedHours)
  const availableHours = toNumberOrNull(workload?.availableWeeklyHours)
  const remainingHours = toNumberOrNull(workload?.remainingHours)
  const overBy = availableHours != null && knownHours != null ? knownHours - availableHours : null
  const queueExceeds = Boolean(workload?.queueExceedsWeek) || (overBy != null && overBy > 0)
  const unscored = workload?.missingEstimateCount ?? 0
  const tone = availableHours == null ? 'neutral' : queueExceeds ? 'warning' : 'success'
  const headline = availableHours == null
    ? 'Weekly availability is not set'
    : queueExceeds
      ? `Over your ${formatCheckingTime(availableHours)} week by ${formatCheckingTime(overBy ?? Math.abs(remainingHours ?? 0))}`
      : workload?.completeForecast
        ? `Fits within your ${formatCheckingTime(availableHours)} week`
        : `Known hours fit within your ${formatCheckingTime(availableHours)} week`

  return (
    <WorkspaceLayout navItems={chiefEditorNavigation(projects, workload)} role="CHIEF_EDITOR" title="Workload">
      <PageTemplate
        backLabel="Projects"
        backTo="/chief-editor"
        breadcrumb={[
          { label: 'Projects', to: '/chief-editor' },
          { label: 'Workload' },
        ]}
        description="Compare the known checking hours in your open queue with the time you can review this week. Unscored versions stay separate."
        title="Workload"
      >
        {loading && <section aria-busy="true" className="feature-card" role="status">Loading workload…</section>}
        {!loading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={() => void load()} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}

        {!loading && !error && workload && (
          <div className="activity-section-stack" id="workload-summary">
            <SummaryStrip
              headline={headline}
              link={{ label: 'Open queue', to: '/chief-editor/queue' }}
              metrics={[
                { label: 'Open versions', value: workload.openCount },
                { label: 'Known queue hours', value: knownHours == null || (knownHours === 0 && unscored > 0) ? '—' : formatCheckingTime(knownHours) },
                {
                  label: 'Hours left',
                  value: availableHours == null
                    ? '—'
                    : remainingHours == null
                      ? '—'
                      : remainingHours < 0
                        ? `${formatCheckingTime(Math.abs(remainingHours))} over`
                        : `${formatCheckingTime(remainingHours)} left`,
                },
              ]}
              note={unscored > 0
                ? `Unscored: ${unscored} ${unscored === 1 ? 'version is' : 'versions are'} not included in the hours above.`
                : 'Every open version has a checking-time estimate.'}
              tone={tone}
            />

            <section aria-labelledby="availability-title" className="activity-section-card workload-panel">
              <div className="section-heading-v2">
                <div>
                  <h2 id="availability-title"><Gauge aria-hidden="true" size={18} /> Weekly availability</h2>
                  <p>This is a saved capacity input, not a calendar. It is used only to compare the known open queue.</p>
                </div>
              </div>
              <form className="workload-form" onSubmit={(event) => void saveAvailability(event)}>
                <div className="field-group">
                  <label htmlFor="availability-hours">Hours I can review per week</label>
                  <input
                    aria-invalid={Boolean(fieldError)}
                    id="availability-hours"
                    inputMode="decimal"
                    max="168"
                    min="0.5"
                    onChange={(event) => { setAvailabilityInput(event.target.value); setFieldError(null) }}
                    placeholder="e.g. 12"
                    step="0.5"
                    type="number"
                    value={availabilityInput}
                  />
                </div>
                <button className="button button--primary" data-primary-action="true" disabled={saving} type="submit">
                  {saving ? 'Saving…' : 'Save availability'}
                </button>
              </form>
              {fieldError && <p className="field-error" role="alert">{fieldError}</p>}
              <p className="field-hint">Saving changes only affects this comparison. It never changes a review or a translator’s work.</p>
            </section>

            {unscored > 0 && (
              <NoDataPanel
                title={`${unscored} ${unscored === 1 ? 'version has' : 'versions have'} no checking-time estimate`}
                action={(
                  <button className="button button--secondary" onClick={() => navigate('/chief-editor/queue')} type="button">
                    Open queue
                  </button>
                )}
              >
                <p>These versions are shown separately. They are not counted as 0 hours and the total is not a complete forecast.</p>
              </NoDataPanel>
            )}
          </div>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
