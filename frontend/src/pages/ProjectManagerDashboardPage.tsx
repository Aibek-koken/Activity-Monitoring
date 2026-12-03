import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw, UsersRound } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { managerNavItems } from '../components/managerNav'
import { ApiError, projectManagerApi, type ManagerActivityProgress, type ManagerAssignment, type ManagerChiefEditorRoster, type ManagerTranslator } from '../lib/api'

function replacementError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 409) {
      return 'That translator is no longer available. Refresh the list and choose someone else.'
    }
    if (error.status === 404) return 'This activity is no longer available in your projects. Refresh the list.'
    if (error.status === 401) return 'Your session has expired. Sign in again to replace a translator.'
    if (error.status === 403) return 'You do not have access to replace translators in this project. Contact your administrator.'
  }
  return 'We could not save the change. Check your connection and try again.'
}

function dashboardError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) return 'Your session has expired. Sign in again to view staffing.'
  if (error instanceof ApiError && error.status === 403) return 'Your account does not have access to this project-manager workspace.'
  return 'We could not load staffing data. Check your connection and try again.'
}

function editorActionError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 409) return 'The editor assignment or recorded capacity changed. Refresh and review the current workload.'
    if (error.status === 404) return 'This project or review is no longer available in your workspace. Refresh the page.'
    if (error.status === 401) return 'Your session has expired. Sign in again to manage Chief Editors.'
    if (error.status === 403) return 'You do not have access to manage Chief Editors in this project.'
  }
  return 'We could not save the editor change. Check your connection and try again.'
}

export function ProjectManagerDashboardPage() {
  const [translators, setTranslators] = useState<ManagerTranslator[]>([])
  const [assignments, setAssignments] = useState<ManagerAssignment[]>([])
  const [selectedProject, setSelectedProject] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sessionExpired, setSessionExpired] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [replacement, setReplacement] = useState<Record<number, number>>({})
  const [saving, setSaving] = useState<number | null>(null)
  const [editorRoster, setEditorRoster] = useState<ManagerChiefEditorRoster | null>(null)
  const [editorChoice, setEditorChoice] = useState<number | ''>('')
  const [editorBusy, setEditorBusy] = useState(false)
  const [reviewEditorChoice, setReviewEditorChoice] = useState<Record<number, number>>({})
  const [progress, setProgress] = useState<Record<number, ManagerActivityProgress>>({})
  const [progressOpen, setProgressOpen] = useState<Record<number, boolean>>({})
  const [progressBusy, setProgressBusy] = useState<number | null>(null)
  const { retry: refreshSession } = useAuth()

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')
    setSessionExpired(false)
    try {
      const data = await projectManagerApi.dashboard()
      setTranslators(data.translators)
      setAssignments(data.assignments)
      setHasLoaded(true)
      setSelectedProject((current) => current || String(data.assignments.find((a) => a.projectName === 'Central Asia Legal Portal')?.projectId
        ?? data.assignments[0]?.projectId ?? ''))
    } catch (caught) {
      setError(dashboardError(caught))
      setSessionExpired(caught instanceof ApiError && caught.status === 401)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const projectId = Number(selectedProject)
    if (!projectId) { setEditorRoster(null); return }
    let current = true
    void projectManagerApi.chiefEditors(projectId).then((roster) => {
      if (current) setEditorRoster(roster)
    }).catch((caught) => {
      if (current) setError(dashboardError(caught))
    })
    return () => { current = false }
  }, [selectedProject])

  const replace = async (assignment: ManagerAssignment) => {
    const translatorId = replacement[assignment.activityId]
    if (!translatorId) return
    setSaving(assignment.activityId)
    setMessage('')
    setError('')
    setSessionExpired(false)
    try {
      await projectManagerApi.replaceTranslator(assignment.activityId, translatorId)
      setMessage(`Responsible translator updated for ${assignment.activityNumber}. Existing work records were kept.`)
      setReplacement((current) => {
        const next = { ...current }
        delete next[assignment.activityId]
        return next
      })
      await load(false)
    } catch (caught) {
      setError(replacementError(caught))
      setSessionExpired(caught instanceof ApiError && caught.status === 401)
    } finally {
      setSaving(null)
    }
  }

  const projects = [...new Map<number, string>(assignments.map((assignment) => [assignment.projectId, assignment.projectName] as [number, string])).entries()]
  const visibleAssignments = assignments.filter((assignment) => String(assignment.projectId) === selectedProject)
  const replacementOptions = (assignment: ManagerAssignment) => {
    const responsible = assignment.translators.find((translator) => translator.responsible)
    const supportingIds = new Set(assignment.translators
      .filter((translator) => !translator.responsible)
      .map((translator) => translator.translatorId))
    return translators.filter((translator) => translator.id !== responsible?.translatorId
      && (translator.available || supportingIds.has(translator.id)))
  }
  const handleErrorAction = () => {
    if (sessionExpired) {
      void refreshSession().then(() => load())
      return
    }
    void load()
  }

  const addEditor = async () => {
    const projectId = Number(selectedProject)
    if (!projectId || !editorChoice) return
    setEditorBusy(true)
    try {
      await projectManagerApi.assignAdditionalEditor(projectId, editorChoice)
      setMessage('Additional Chief Editor assigned. The responsible editor remains assigned.')
      setEditorChoice('')
      setEditorRoster(await projectManagerApi.chiefEditors(projectId))
    } catch (caught) { setError(editorActionError(caught)) } finally { setEditorBusy(false) }
  }

  const moveReview = async (reviewId: number) => {
    const projectId = Number(selectedProject)
    const editorId = reviewEditorChoice[reviewId]
    if (!projectId || !editorId) return
    setEditorBusy(true)
    try {
      await projectManagerApi.reassignReview(projectId, reviewId, editorId)
      setMessage('Open review transferred to the selected Chief Editor.')
      setEditorRoster(await projectManagerApi.chiefEditors(projectId))
    } catch (caught) { setError(editorActionError(caught)) } finally { setEditorBusy(false) }
  }

  const toggleProgress = async (activityId: number) => {
    const nextOpen = !progressOpen[activityId]
    setProgressOpen((current) => ({ ...current, [activityId]: nextOpen }))
    if (!nextOpen || progress[activityId]) return
    setProgressBusy(activityId)
    try {
      const data = await projectManagerApi.progress(activityId)
      setProgress((current) => ({ ...current, [activityId]: data }))
    }
    catch (caught) { setError(dashboardError(caught)) } finally { setProgressBusy(null) }
  }

  const volume = (value: number | null | undefined, unit = 'pages') => value == null ? 'No data' : `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}`

  return (
    <WorkspaceLayout
      role="PROJECT_MANAGER"
      title="Translator staffing"
      navItems={managerNavItems}
    >
      <div className="workspace-content">
        <section className="workspace-hero">
          <div><h1>Translator staffing</h1><p>Review current workload and find a replacement when an activity needs one.</p></div>
        </section>
        {error && <section className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" type="button" onClick={handleErrorAction}>{sessionExpired ? 'Sign in again' : <><RefreshCw size={16} aria-hidden="true" /> Retry</>}</button></section>}
        {message && <p className="manager-message" role="status">{message}</p>}
        {!hasLoaded && loading && <section className="feature-card" aria-busy="true">Loading staffing data…</section>}
        {hasLoaded && <>
          <section className="profile-card" aria-labelledby="availability-title">
            <div className="profile-card__heading"><span className="profile-card__icon" aria-hidden="true"><UsersRound size={20} /></span><div><h2 id="availability-title">Translator availability</h2><p><strong>Available</strong> means no open activities in your projects. Finished, in-review, corrected, and completed activities do not count. This estimate does not include schedules or time off.</p></div></div>
            {translators.length === 0 ? <p className="manager-empty">No active translator accounts were found. Ask an administrator to add translators.</p> : <div className="manager-people">
              {translators.map((translator) => <article className="manager-person" key={translator.id}>
                <span className="user-chip__avatar" aria-hidden="true">{translator.initials}</span>
                <strong>{translator.name}</strong>
                <span className={`manager-status${translator.available ? ' manager-status--available' : ''}`}>{translator.available ? 'Available' : 'Busy'}</span>
                <small>{translator.openActivities} open {translator.openActivities === 1 ? 'activity' : 'activities'} in your projects</small>
              </article>)}
            </div>}
          </section>
          <section className="profile-card manager-workload" aria-labelledby="workload-title">
            <div className="profile-card__heading manager-workload__heading"><div><h2 id="workload-title">Current workload</h2><p>Each activity appears once. Supporting translators are shown with the responsible translator.</p></div><label>Project<select aria-label="Filter workload by project" disabled={projects.length === 0} value={selectedProject} onChange={(event) => setSelectedProject(event.target.value)}>{projects.length === 0 ? <option value="">No assigned projects</option> : projects.map(([id, project]) => <option key={id} value={id}>{project}</option>)}</select></label></div>
            {selectedProject && editorRoster && <section className="manager-editor-roster" aria-labelledby="editor-roster-title">
              <div className="profile-card__heading"><div><h3 id="editor-roster-title">Chief Editor coverage</h3><p>Add an assisting editor without changing the project's responsible editor. Open reviews can then be transferred individually.</p></div></div>
              <div className="manager-editor-roster__people">{editorRoster.assignedEditors.map((editor) => <article key={editor.id}><strong>{editor.name}{editor.responsible ? ' · Responsible' : ' · Supporting'}</strong><span>{editor.openReviews} open reviews · {editor.expectedHours} estimated hours / {editor.weeklyAvailabilityHours ?? 'no availability saved'} weekly hours · {editor.reviewsWithoutEstimate} reviews without an estimate</span></article>)}</div>
              <div className="manager-replace manager-editor-roster__assign"><label htmlFor="additional-editor">Available Chief Editor</label><select id="additional-editor" value={editorChoice} onChange={(event) => setEditorChoice(event.target.value ? Number(event.target.value) : '')}><option value="">Choose an editor</option>{editorRoster.availableEditors.map((editor) => <option key={editor.id} value={editor.id}>{editor.name} · {editor.expectedHours} of {editor.weeklyAvailabilityHours} hours used</option>)}</select><button className="button button--secondary button--compact" type="button" disabled={!editorChoice || editorBusy} onClick={() => void addEditor()}>{editorBusy ? 'Saving…' : 'Assign additional editor'}</button>{editorRoster.availableEditors.length === 0 && <small>No editor from another project has confirmed free capacity. Missing weekly availability or unestimated reviews count as unknown.</small>}</div>
              {editorRoster.openReviews.length > 0 && <div className="manager-editor-roster__reviews"><h4>Open reviews</h4>{editorRoster.openReviews.map((review) => <div className="manager-editor-roster__review" key={review.reviewId}><span><strong>{review.activityNumber}</strong> · {review.activityName}<small>Currently assigned to {review.currentEditorName}</small></span><select aria-label={`New editor for ${review.activityNumber}`} value={reviewEditorChoice[review.reviewId] ?? ''} onChange={(event) => setReviewEditorChoice((current) => ({ ...current, [review.reviewId]: Number(event.target.value) }))}><option value="">Transfer to…</option>{editorRoster.assignedEditors.filter((editor) => editor.id !== review.currentEditorId).map((editor) => <option key={editor.id} value={editor.id}>{editor.name}</option>)}</select><button className="button button--secondary button--compact" type="button" disabled={!reviewEditorChoice[review.reviewId] || editorBusy} onClick={() => void moveReview(review.reviewId)}>Transfer review</button></div>)}</div>}
            </section>}
            {visibleAssignments.length === 0 ? <p className="manager-empty">No translator assignments in this project yet.</p> : <div className="record-table-wrapper"><table className="record-table manager-workload-table"><thead><tr><th>Activity</th><th>Project</th><th>Status</th><th>Assigned translators</th><th>Replace responsible</th></tr></thead><tbody>
              {visibleAssignments.map((assignment) => {
                const candidates = replacementOptions(assignment)
                const responsible = assignment.translators.find((translator) => translator.responsible)
                return <tr key={assignment.activityId}>
                  <td><strong>{assignment.activityNumber}</strong><br />{assignment.activityName}<button type="button" className="button button--secondary button--compact manager-progress-toggle" onClick={() => void toggleProgress(assignment.activityId)}>{progressOpen[assignment.activityId] ? 'Hide progress' : 'View progress'}</button>{progressOpen[assignment.activityId] && <div className="manager-progress" aria-live="polite">{progressBusy === assignment.activityId ? 'Loading progress…' : progress[assignment.activityId] ? <><span><strong>Actual completed volume:</strong> {volume(progress[assignment.activityId].completedVolume, progress[assignment.activityId].volumeUnitLabel)}</span><span><strong>Known hours spent:</strong> {progress[assignment.activityId].knownHours == null ? 'No data' : `${progress[assignment.activityId].knownHours} hours`}</span><span><strong>Remaining:</strong> {volume(progress[assignment.activityId].remainingVolume, progress[assignment.activityId].volumeUnitLabel)}</span><span><strong>Estimated total:</strong> {volume(progress[assignment.activityId].estimatedTotalVolume, progress[assignment.activityId].volumeUnitLabel)}{progress[assignment.activityId].estimateDate ? ` · as of ${progress[assignment.activityId].estimateDate}` : ''}</span><small>Actual volume sums all submitted daily records and may include duplicate source pages where translators' scopes overlap. {progress[assignment.activityId].workRecordCount} work records.</small></> : 'Progress could not be loaded.'}</div>}</td>
                  <td>{assignment.projectName}</td>
                  <td>{assignment.status.replaceAll('_', ' ').toLowerCase()}</td>
                  <td><div className="manager-assigned-translators">{assignment.translators.map((translator) => <span key={translator.translatorId}>{translator.translatorName}<small>{translator.responsible ? 'Responsible' : 'Supporting'}</small></span>)}</div></td>
                  <td>{responsible ? <div className="manager-replace"><select aria-label={`Replacement for ${assignment.activityNumber}`} aria-describedby={`replacement-help-${assignment.activityId}`} value={replacement[assignment.activityId] ?? ''} disabled={saving === assignment.activityId} onChange={(event) => setReplacement((current) => ({ ...current, [assignment.activityId]: Number(event.target.value) }))}><option value="">Choose a translator</option>{candidates.map((person) => <option key={person.id} value={person.id}>{person.name}{person.available ? '' : ' · supporting'}</option>)}</select><button className="button button--secondary button--compact" disabled={!replacement[assignment.activityId] || saving === assignment.activityId} onClick={() => void replace(assignment)} type="button">{saving === assignment.activityId ? 'Saving…' : 'Replace'}</button>{candidates.length === 0 && <small className="manager-no-options">No available or supporting translator can replace this person. The current assignment stays active.</small>}<small id={`replacement-help-${assignment.activityId}`} className="manager-replace__help">Choose someone available, or promote a supporting translator on this activity.</small></div> : <span className="manager-supporting">No responsible translator assigned</span>}</td>
                </tr>
              })}
            </tbody></table></div>}
          </section>
        </>}
      </div>
    </WorkspaceLayout>
  )
}
