import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, RefreshCw, Search } from 'lucide-react'
import { useMutationFeedback } from '../components/Feedback'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { PageTemplate } from '../components/PageTemplate'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ApiError, managerEditorApi } from '../lib/api'
import type { ManagerEditor, ManagerOpenReview, ManagerProjectEditors } from '../types/manager-editor'

const capacityLabels = { AVAILABLE: 'Has capacity', FULL: 'Full', OVERLOADED: 'Overloaded', UNKNOWN: 'Not reported' } as const
const numberFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })
function hours(value: number | string | null | undefined) {
  return value == null ? 'Not reported' : numberFormat.format(Number(value)) + ' h'
}
function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session expired. Sign in again.'
    if (error.status === 403) return 'You do not have access, or your security token expired.'
    if (error.status === 404 || error.status === 409) return 'The assignment or review changed. Refresh the project and try again.'
    if (error.status === 400) return 'The selected editor is no longer available.'
  }
  return 'We could not complete the request. Check your connection and retry.'
}

function EditorCard({ editor, assignment }: { editor: ManagerEditor; assignment?: string }) {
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
    <small className="editor-note">{workload.completeForecast && workload.remainingHours != null
      ? Number(workload.remainingHours) < 0 ? hours(Math.abs(Number(workload.remainingHours))) + ' over weekly capacity' : hours(workload.remainingHours) + ' spare capacity'
      : 'Forecast incomplete — spare capacity is not confirmed.'}</small>
  </article>
}

type PendingAction = { kind: 'assign'; editor: ManagerEditor } | { kind: 'transfer'; editor: ManagerEditor; review: ManagerOpenReview }

function ProjectEditors({ projectId }: { projectId: number }) {
  const { notify, flash } = useMutationFeedback()
  const [data, setData] = useState<ManagerProjectEditors | null>(null)
  const [reviews, setReviews] = useState<ManagerOpenReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [candidateId, setCandidateId] = useState('')
  const [targets, setTargets] = useState<Record<number, string>>({})
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [saving, setSaving] = useState(false)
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
        setError('')
      })
      .catch((caught: unknown) => { if (active) { setData(null); setError(errorMessage(caught)) } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [projectId, refresh])

  function reload() {
    setLoading(true)
    setError('')
    setPending(null)
    setCandidateId('')
    setTargets({})
    setRefresh((current) => current + 1)
  }

  async function confirm() {
    if (!pending || saving || loading) return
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
      setError(errorMessage(caught))
      setPending(null)
    } finally {
      setSaving(false)
    }
  }

  const assigned = data?.assignedEditors ?? []
  const assistants = assigned.filter((item) => !item.responsible && item.editor.active).map((item) => item.editor)
  const eligible = (data?.candidates ?? []).filter((editor) => editor.active && editor.capacityStatus === 'AVAILABLE')
  const candidate = eligible.find((editor) => String(editor.editorId) === candidateId)
  const hasResponsible = assigned.some((item) => item.responsible)

  return <>
    <div className="editor-toolbar">
      <span>Workload includes each editor’s open queue across projects.</span>
      <button className="button button--secondary button--compact" disabled={loading || saving} onClick={reload} type="button">
        <RefreshCw size={16} aria-hidden="true" /> Refresh
      </button>
    </div>
    {error && <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p></div>}
    {message && <p className="manager-message" role="status">{message}</p>}
    {loading && <p className="feature-card" role="status">Loading project editors and reviews…</p>}
    {!loading && data && <>
      <div className="editor-summary">
        <div><span>Open reviews</span><strong>{reviews.length}</strong></div>
        <div><span>Additional editors</span><strong>{assigned.filter((item) => !item.responsible).length}</strong></div>
        <div><span>Candidates within capacity</span><strong>{eligible.length}</strong></div>
      </div>
      <section className="profile-card" aria-labelledby="assigned-editors-heading">
        <div className="profile-card__heading"><div><h2 id="assigned-editors-heading">Assigned editors</h2><p>The responsible editor remains accountable for the project.</p></div></div>
        {assigned.length ? <div className="editor-grid">{assigned.map((item) =>
          <EditorCard key={item.editor.editorId} editor={item.editor} assignment={item.responsible ? 'Responsible editor' : 'Additional editor'} />)}</div>
          : <p className="manager-empty">No editors are assigned to this project yet.</p>}
      </section>
      <section className="profile-card" aria-labelledby="candidates-heading">
        <div className="profile-card__heading"><div><h2 id="candidates-heading">Additional editor candidates</h2><p>Only active editors from other projects with confirmed spare capacity can be assigned.</p></div></div>
        {!hasResponsible && <p className="manager-empty">This project needs a responsible editor before an additional editor can be assigned.</p>}
        {data.candidates.length ? <div className="editor-grid">{data.candidates.map((editor) => <EditorCard key={editor.editorId} editor={editor} />)}</div>
          : <p className="manager-empty">No other project editors are available to consider.</p>}
        {eligible.length === 0 && data.candidates.length > 0 && <p className="manager-empty">No candidate has confirmed spare capacity. Ask an editor to update availability and review estimates.</p>}
        <div className="editor-action">
          <label>Choose additional editor<select value={candidateId} disabled={saving || !hasResponsible || !eligible.length || !!pending} onChange={(event) => setCandidateId(event.target.value)}>
            <option value="">Select an editor</option>{eligible.map((editor) => <option key={editor.editorId} value={editor.editorId}>{editor.fullName}</option>)}
          </select></label>
          <button className="button button--primary" type="button" disabled={!candidate || !hasResponsible || saving || !!pending}
            onClick={() => candidate && setPending({ kind: 'assign', editor: candidate })}>Assign editor</button>
        </div>
      </section>
      <section className="profile-card" aria-labelledby="open-reviews-heading">
        <div className="profile-card__heading"><div><h2 id="open-reviews-heading">Open reviews</h2><p>Transfer a selected review to an assigned additional editor. Documents and notes stay with the review.</p></div></div>
        {reviews.length === 0 ? <p className="manager-empty">No open reviews in this project.</p> : <div className="editor-review-list">
          {reviews.map((review) => {
            const options = assistants.filter((editor) => editor.editorId !== review.editorId)
            const target = options.find((editor) => String(editor.editorId) === targets[review.reviewId])
            return <article className="editor-review" key={review.reviewId}>
              <div><strong>{review.activityNumber} · {review.activityName}</strong><small>{review.kind === 'FINAL' ? 'Final review' : 'Weekly review'} · Cycle {review.cycleNumber} · {hours(review.expectedCheckingHours)}</small><small>Current editor: {review.editorName}</small></div>
              {options.length ? <div className="editor-action editor-action--review">
                <label>Transfer {review.activityNumber} to<select aria-label={'Transfer ' + review.activityNumber + ' to'} value={targets[review.reviewId] ?? ''} disabled={saving || !!pending} onChange={(event) => setTargets((current) => ({ ...current, [review.reviewId]: event.target.value }))}>
                  <option value="">Select an editor</option>{options.map((editor) => <option key={editor.editorId} value={editor.editorId}>{editor.fullName}</option>)}
                </select></label>
                <button className="button button--secondary" type="button" disabled={!target || saving || !!pending}
                  onClick={() => target && setPending({ kind: 'transfer', editor: target, review })}>Transfer <ArrowRight size={16} aria-hidden="true" /></button>
              </div> : <small>No other additional editor assigned.</small>}
            </article>
          })}
        </div>}
      </section>
    </>}
    {pending && <dialog ref={dialogRef} className="editor-confirm" aria-labelledby="editor-confirm-heading"
        onCancel={(event) => { event.preventDefault(); if (!saving) setPending(null) }}>
        <h2 id="editor-confirm-heading">{pending.kind === 'assign' ? 'Confirm assignment' : 'Confirm review transfer'}</h2>
        <p>{pending.kind === 'assign'
          ? 'Assign ' + pending.editor.fullName + ' as an additional editor? The responsible editor stays unchanged.'
          : 'Transfer ' + pending.review.activityNumber + ' from ' + pending.review.editorName + ' to ' + pending.editor.fullName + '? The new editor will take over this review.'}</p>
        {pending.kind === 'transfer' && <p className="editor-note">Review transfer does not reserve weekly capacity. Check the editor’s workload before confirming.</p>}
        <div className="editor-confirm__actions">
          <button className="button button--secondary" autoFocus disabled={saving} onClick={() => setPending(null)} type="button">Cancel</button>
          <button className="button button--primary" disabled={saving} onClick={() => void confirm()} type="button">{saving ? 'Saving…' : 'Confirm'}</button>
        </div>
      </dialog>}
  </>
}

export function ProjectManagerEditorsPage() {
  const { projects: navigationProjects } = useManagerProjects()
  const [projects, setProjects] = useState<ManagerProjectEditors[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    void managerEditorApi.projects().then(async (result) => {
      const withEditors = await Promise.all(result.projects.map(async (project) => {
        try {
          return await managerEditorApi.projectEditors(project.projectId)
        } catch {
          return { ...project, assignedEditors: [], candidates: [] }
        }
      }))
      if (!active) return
      setProjects(withEditors)
      setError('')
    }).catch((caught: unknown) => { if (active) setError(errorMessage(caught)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  const selectedProject = projects.find((project) => project.projectId === selected) ?? null
  const normalizedQuery = query.trim().toLowerCase()
  const visibleProjects = projects.filter((project) => {
    if (!normalizedQuery) return true
    const editorNames = project.assignedEditors.map((item) => item.editor.fullName).join(' ')
    return `${project.projectName} ${editorNames}`.toLowerCase().includes(normalizedQuery)
  })

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Chief Editors" navItems={managerNavigation(navigationProjects)}>
    <PageTemplate
      breadcrumb={selectedProject
        ? [
            { label: 'Command center', to: '/project-manager' },
            { label: 'Chief Editors' },
            { label: selectedProject.projectName },
          ]
        : [
            { label: 'Command center', to: '/project-manager' },
            { label: 'Chief Editors' },
          ]}
      description={selectedProject
        ? `Manage editors and review transfers for ${selectedProject.projectName}.`
        : 'Projects first: see who is assigned to each project, then open one to manage its editors and open reviews.'}
      title={selectedProject ? selectedProject.projectName : 'Chief Editors'}
    >
      <div className="editor-workspace">
        {loading && <p role="status">Loading projects and editor assignments…</p>}
        {error && <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" type="button" onClick={() => setRefresh((current) => current + 1)}>Retry</button></div>}
        {!loading && !error && projects.length === 0 && <div className="empty-state"><h2>No projects yet</h2><p>Your assigned projects will appear here.</p></div>}

        {!loading && !error && projects.length > 0 && !selected && (
          <section className="profile-card editor-project-picker" aria-labelledby="editor-project-picker-title">
            <div className="manager-list-head">
              <div>
                <h2 id="editor-project-picker-title">Projects and assigned editors</h2>
                <p>{projects.length} {projects.length === 1 ? 'project' : 'projects'} · choose one to manage its editorial team.</p>
              </div>
              <label>Search projects or editors
                <span className="filter-search">
                  <Search aria-hidden="true" size={17} />
                  <input onChange={(event) => setQuery(event.target.value)} placeholder="Project or editor name" type="search" value={query} />
                </span>
              </label>
            </div>
            {visibleProjects.length === 0 ? <p className="manager-empty">No project or editor matches this search.</p> : (
              <div className="editor-project-picker__rows">
                {visibleProjects.map((project) => {
                  const responsible = project.assignedEditors.find((item) => item.responsible)?.editor
                  const supporting = project.assignedEditors.filter((item) => !item.responsible).map((item) => item.editor.fullName)
                  return (
                    <button className="editor-project-picker__row" key={project.projectId} onClick={() => setSelected(project.projectId)} type="button">
                      <span>
                        <strong>{project.projectName}</strong>
                        <small>{responsible ? `Responsible: ${responsible.fullName}` : 'No responsible editor'}{supporting.length ? ` · Supporting: ${supporting.join(', ')}` : ' · No supporting editors'}</small>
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
          <>
            <button className="button button--secondary button--compact editor-project-back" onClick={() => setSelected(null)} type="button">
              <ArrowLeft aria-hidden="true" size={16} /> All projects
            </button>
            <ProjectEditors key={selectedProject.projectId} projectId={selectedProject.projectId} />
          </>
        )}
      </div>
    </PageTemplate>
  </WorkspaceLayout>
}
