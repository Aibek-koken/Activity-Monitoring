import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react'
import { useMutationFeedback } from '../components/Feedback'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { FilterField, FilterSearch } from '../components/FilterBar'
import { PageTemplate } from '../components/PageTemplate'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ApiError, managerEditorApi } from '../lib/api'
import type { ManagerEditor, ManagerOpenReview, ManagerProjectEditors } from '../types/manager-editor'

const capacityLabels = { AVAILABLE: 'Has capacity', FULL: 'Full', OVERLOADED: 'Overloaded', UNKNOWN: 'Unknown capacity' } as const
const numberFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })
function hours(value: number | string | null | undefined) {
  return value == null ? 'Not reported' : numberFormat.format(Number(value)) + ' h'
}
function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session expired. Sign in again.'
    if (error.status === 403) return 'You do not have access, or your security token expired.'
    if (error.status === 409 || error.status === 400) return error.message
    if (error.status === 404) return 'This project or review is no longer available.'
  }
  return 'We could not complete the request. Check your connection and retry.'
}

function capacityNote({ workload }: ManagerEditor) {
  const remaining = workload.remainingHours
  if (workload.availableWeeklyHours == null || remaining == null) return 'Weekly availability has not been reported.'
  if (Number(remaining) < 0) {
    const excess = hours(Math.abs(Number(remaining)))
    return workload.completeForecast ? `${excess} over weekly capacity` : `At least ${excess} over weekly capacity`
  }
  if (Number(remaining) === 0) return 'Known checking work fills the weekly capacity.'
  if (!workload.completeForecast) return 'Open reviews are missing checking estimates.'
  return `${hours(remaining)} spare capacity`
}

function EditorCard({ editor, assignment, children }: { editor: ManagerEditor; assignment?: string; children?: ReactNode }) {
  const workload = editor.workload
  const capacity = workload.availableWeeklyHours
  const percent = capacity != null && Number(capacity) > 0
    ? Math.min(100, Math.max(0, Number(workload.knownExpectedHours) / Number(capacity) * 100))
    : null
  return <article className="editor-card">
    <div className="editor-card__top">
      <span className="user-chip__avatar" aria-hidden="true">{editor.initials}</span>
      <div><strong>{editor.fullName}</strong>{assignment && <small>{assignment}</small>}</div>
      <span className={'editor-capacity editor-capacity--' + editor.capacityStatus.toLowerCase()}>
        {editor.active ? capacityLabels[editor.capacityStatus] : 'Inactive'}
      </span>
    </div>
    <dl className="editor-metrics">
      <div><dt>Open reviews</dt><dd>{workload.openCount}</dd></div>
      <div><dt>Known queue</dt><dd>{hours(workload.knownExpectedHours)}</dd></div>
      <div><dt>Weekly capacity</dt><dd>{hours(capacity)}</dd></div>
      <div><dt>Unestimated</dt><dd>{workload.missingEstimateCount}</dd></div>
    </dl>
    {percent !== null && <div className="editor-meter" role="meter" aria-label="Known queue as share of weekly capacity" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
      <span className={editor.capacityStatus === 'OVERLOADED' ? 'editor-meter--overloaded' : ''} style={{ width: percent + '%' }} />
    </div>}
    <small className="editor-note">{capacityNote(editor)}</small>
    {children}
  </article>
}

type PendingAction = { kind: 'assign'; editor: ManagerEditor } | { kind: 'transfer'; editor: ManagerEditor; review: ManagerOpenReview }

function ProjectEditors({ projectId, onBack }: { projectId: number; onBack: () => void }) {
  const { notify, flash } = useMutationFeedback()
  const [data, setData] = useState<ManagerProjectEditors | null>(null)
  const [reviews, setReviews] = useState<ManagerOpenReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [candidateQuery, setCandidateQuery] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [targets, setTargets] = useState<Record<number, string>>({})
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (pending && dialogRef.current && !dialogRef.current.open) {
      // jsdom does not implement showModal; use open for test environments only.
      if (typeof dialogRef.current.showModal === 'function') dialogRef.current.showModal()
      else dialogRef.current.setAttribute('open', '')
    }
  }, [pending])

  useEffect(() => {
    let active = true
    void Promise.all([managerEditorApi.projectEditors(projectId), managerEditorApi.openReviews(projectId)])
      .then(([editors, queue]) => {
        if (!active) return
        setData(editors)
        setReviews(queue.reviews)
      })
      .catch((caught: unknown) => { if (active) { setData(null); setError(errorMessage(caught)) } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [projectId, refresh])

  function reload() {
    setLoading(true)
    setError('')
    setPending(null)
    setTargets({})
    setRefresh((current) => current + 1)
  }

  function cancelConfirmation() {
    if (submitting.current) return
    dialogRef.current?.close?.()
    setPending(null)
  }

  async function confirm() {
    if (!pending || submitting.current || loading) return
    submitting.current = true
    setSaving(true)
    setError('')
    setMessage('')
    try {
      if (pending.kind === 'assign') {
        await managerEditorApi.assign(projectId, pending.editor.editorId)
        setMessage(pending.editor.fullName + ' was assigned as an additional editor.')
        notify({ message: `Editor assigned · ${pending.editor.fullName} · ${data?.projectName ?? 'Project'}`, tone: 'success' })
        flash('assigned-editors-heading', 'Assigned')
      } else {
        await managerEditorApi.transfer(projectId, pending.review.reviewId, pending.editor.editorId, pending.review.editorId)
        setMessage('Review for ' + pending.review.activityNumber + ' was transferred to ' + pending.editor.fullName + '.')
        notify({ message: `Review transferred · ${pending.review.activityNumber} · ${pending.editor.fullName}`, tone: 'success' })
        flash('open-reviews-heading', 'Transferred')
      }
      reload()
    } catch (caught) {
      if (caught instanceof ApiError && [400, 404, 409].includes(caught.status)) reload()
      setError(errorMessage(caught))
      setPending(null)
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  const assigned = data?.assignedEditors ?? []
  const assistants = assigned.filter((item) => !item.responsible && item.editor.active).map((item) => item.editor)
  const eligible = (data?.candidates ?? []).filter((editor) => editor.active && editor.capacityStatus === 'AVAILABLE')
  const visibleCandidates = (availableOnly ? eligible : data?.candidates ?? []).filter((editor) =>
    editor.fullName.toLowerCase().includes(candidateQuery.trim().toLowerCase()))
  const hasResponsible = assigned.some((item) => item.responsible)

  return <>
    <div className="editor-toolbar">
      <button className="button button--secondary button--compact" disabled={saving} onClick={onBack} type="button">
        <ArrowLeft aria-hidden="true" size={16} /> All projects
      </button>
      <button className="button button--secondary button--compact" disabled={loading || saving} onClick={reload} type="button">
        <RefreshCw size={16} aria-hidden="true" /> {error ? 'Retry' : 'Refresh'}
      </button>
    </div>
    {error && <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p></div>}
    {message && <p className="manager-message" role="status">{message}</p>}
    {loading && <p className="feature-card" role="status">Loading project editors and reviews…</p>}
    {!loading && data && <>
      <dl className="editor-summary" aria-label="Project staffing summary">
        <div><dt>Open reviews</dt><dd>{reviews.length}</dd></div>
        <div><dt>Additional editors</dt><dd>{assigned.filter((item) => !item.responsible).length}</dd></div>
        <div><dt>Available candidates</dt><dd>{eligible.length}</dd></div>
      </dl>
      <section className="profile-card" aria-labelledby="assigned-editors-heading">
        <div className="profile-card__heading"><div><h2 id="assigned-editors-heading">Assigned editors</h2><p>Workload includes each editor’s open reviews across projects.</p></div></div>
        {assigned.length ? <div className="editor-grid">{assigned.map((item) =>
          <EditorCard key={item.editor.editorId} editor={item.editor} assignment={item.responsible ? 'Responsible editor' : 'Additional editor'} />)}</div>
          : <p className="manager-empty">No editors are assigned to this project yet.</p>}
      </section>
      <section className="profile-card" aria-labelledby="candidates-heading">
        <div className="profile-card__heading"><div><h2 id="candidates-heading">Additional editor candidates</h2><p>Only active editors from other projects with confirmed spare capacity can be assigned.</p></div></div>
        {!hasResponsible && <p className="manager-empty">This project needs a responsible editor before an additional editor can be assigned.</p>}
        {data.candidates.length > 0 ? <>
          <div className="editor-candidate-filters">
            <FilterField label="Search candidates" htmlFor="candidate-search">
              <FilterSearch id="candidate-search" value={candidateQuery} onChange={setCandidateQuery} placeholder="Editor name" />
            </FilterField>
            <label><input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} /> Available only</label>
          </div>
          {visibleCandidates.length ? <div className="editor-grid">{visibleCandidates.map((editor) =>
            <EditorCard key={editor.editorId} editor={editor}>
              {editor.active && editor.capacityStatus === 'AVAILABLE' &&
                <button className="button button--primary button--compact" type="button" disabled={!hasResponsible || saving}
                  aria-label={`Assign ${editor.fullName}`} onClick={() => setPending({ kind: 'assign', editor })}>Assign editor</button>}
            </EditorCard>)}</div>
            : <p className="manager-empty">No editors match these filters.</p>}
          {eligible.length === 0 && <p className="manager-empty">No candidate has confirmed spare capacity.</p>}
        </> : <p className="manager-empty">No editors from other projects to consider.</p>}
      </section>
      <section className="profile-card" aria-labelledby="open-reviews-heading">
        <div className="profile-card__heading"><div><h2 id="open-reviews-heading">Open reviews</h2><p>Transfer a selected review to an assigned additional editor. Documents and notes stay with the review.</p></div></div>
        {reviews.length === 0 ? <p className="manager-empty">No open reviews in this project.</p> : <div className="editor-review-list">
          {reviews.map((review) => {
            const options = assistants.filter((editor) => editor.editorId !== review.editorId)
            const target = options.find((editor) => String(editor.editorId) === targets[review.reviewId])
            return <article className="editor-review" key={review.reviewId}>
              <div><strong>{review.activityNumber} · {review.activityName}</strong><small>{review.kind === 'FINAL' ? 'Final review' : 'Weekly review'} · Cycle {review.cycleNumber} · Checking estimate: {hours(review.expectedCheckingHours)}</small><small>Current editor: {review.editorName}</small></div>
              {options.length ? <div className="editor-action editor-action--review">
                <label>Transfer {review.activityNumber} to<select aria-label={'Transfer ' + review.activityNumber + ' to'} value={targets[review.reviewId] ?? ''} disabled={saving || !!pending} onChange={(event) => setTargets((current) => ({ ...current, [review.reviewId]: event.target.value }))}>
                  <option value="">Select an editor</option>{options.map((editor) => <option key={editor.editorId} value={editor.editorId}>{editor.fullName}</option>)}
                </select></label>
                <button className="button button--secondary" type="button" disabled={!target || saving}
                  onClick={() => target && setPending({ kind: 'transfer', editor: target, review })}>Transfer <ArrowRight size={16} aria-hidden="true" /></button>
              </div> : <small>No other additional editor assigned.</small>}
            </article>
          })}
        </div>}
      </section>
    </>}
    {pending && <dialog ref={dialogRef} className="editor-confirm" aria-labelledby="editor-confirm-heading"
        onCancel={(event) => { event.preventDefault(); cancelConfirmation() }}>
        <h2 id="editor-confirm-heading">{pending.kind === 'assign' ? 'Confirm assignment' : 'Confirm review transfer'}</h2>
        <p>{pending.kind === 'assign'
          ? 'Assign ' + pending.editor.fullName + ' as an additional editor? The responsible editor stays unchanged.'
          : 'Transfer ' + pending.review.activityNumber + ' from ' + pending.review.editorName + ' to ' + pending.editor.fullName + '? The new editor will take over this review.'}</p>
        {pending.kind === 'transfer' && <p className="editor-note">Review transfer does not reserve weekly capacity. Check the editor’s workload before confirming.</p>}
        <div className="editor-confirm__actions">
          <button className="button button--secondary" autoFocus disabled={saving} onClick={cancelConfirmation} type="button">Cancel</button>
          <button className="button button--primary" disabled={saving} onClick={() => void confirm()} type="button">{saving ? 'Saving…' : 'Confirm'}</button>
        </div>
      </dialog>}
  </>
}

export function ProjectManagerEditorsPage() {
  const { projects, loading, error, reload } = useManagerProjects()
  const [selected, setSelected] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const selectedProject = projects.find((project) => project.id === selected)
  const normalizedQuery = query.trim().toLowerCase()
  const visibleProjects = projects.filter((project) => {
    if (!normalizedQuery) return true
    const editorNames = (project.additionalChiefEditors ?? []).map((editor) => editor.name).join(' ')
    return `${project.name} ${project.responsibleChiefEditorName ?? ''} ${editorNames}`.toLowerCase().includes(normalizedQuery)
  })

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Chief Editors" navItems={managerNavigation()}>
    <PageTemplate
      breadcrumb={selectedProject
        ? [
            { label: 'Command center', to: '/project-manager' },
            { label: 'Chief Editors' },
            { label: selectedProject.name },
          ]
        : [
            { label: 'Command center', to: '/project-manager' },
            { label: 'Chief Editors' },
          ]}
      description={selectedProject ? undefined : 'Select a project to manage its editors and transfer open reviews.'}
      title={selectedProject ? selectedProject.name : 'Chief Editors'}
    >
      <div className="editor-workspace">
        {loading && <p role="status">Loading projects and editor assignments…</p>}
        {error && <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" type="button" onClick={reload}>Retry</button></div>}
        {!loading && !error && projects.length === 0 && <div className="empty-state"><h2>No projects yet</h2><p>Your assigned projects will appear here.</p></div>}

        {!loading && !error && projects.length > 0 && !selected && (
          <section className="profile-card editor-project-picker" aria-labelledby="editor-project-picker-title">
            <div className="manager-list-head">
              <div>
                <h2 id="editor-project-picker-title">Projects and assigned editors</h2>
                <p>{projects.length} {projects.length === 1 ? 'project' : 'projects'}</p>
              </div>
              <FilterField label="Search projects or editors" htmlFor="project-search">
                <FilterSearch id="project-search" value={query} onChange={setQuery} placeholder="Project or editor name" />
              </FilterField>
            </div>
            {visibleProjects.length === 0 ? <p className="manager-empty">No project or editor matches this search.</p> : (
              <div className="editor-project-picker__rows">
                {visibleProjects.map((project) => {
                  const responsible = project.responsibleChiefEditorName
                  const supporting = (project.additionalChiefEditors ?? []).map((editor) => editor.name)
                  return (
                    <button className="editor-project-picker__row" key={project.id} onClick={() => setSelected(project.id)} type="button">
                      <span>
                        <strong>{project.name}</strong>
                        <small>{responsible ? `Responsible: ${responsible}` : 'No responsible editor'}{supporting.length ? ` · Supporting: ${supporting.join(', ')}` : ' · No supporting editors'}</small>
                      </span>
                      <span className={`availability-chip availability-chip--${responsible ? 'positive' : 'warning'}`}>
                        {responsible ? 'Covered' : 'Needs editor'}
                      </span>
                      <ArrowRight aria-hidden="true" size={18} />
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {!loading && !error && selectedProject && (
          <ProjectEditors key={selectedProject.id} projectId={selectedProject.id} onBack={() => {
            setSelected(null)
            void reload()
          }} />
        )}
      </div>
    </PageTemplate>
  </WorkspaceLayout>
}
