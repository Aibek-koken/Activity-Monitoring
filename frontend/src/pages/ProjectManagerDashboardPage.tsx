import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ChevronDown, PenLine, RefreshCw, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ManagerEditorStaffing } from '../components/ManagerEditorStaffing'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ApiError, managerProgressApi, projectManagerApi, type ManagerAssignment, type ManagerChiefEditorOption, type ManagerTranslator } from '../lib/api'

function WorkloadMetrics({ activityId }: { activityId: number }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof managerProgressApi.progress>> | null>(null)
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    setFailed(false)
    void managerProgressApi.progress(activityId).then((value) => { if (active) setData(value) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [activityId, revision])
  if (failed) return <td className="workload-metrics-loading" colSpan={6} data-label="Metrics"><button className="manager-text-button" type="button" onClick={() => setRevision((value) => value + 1)}>Retry metrics</button></td>
  if (!data) return <td className="workload-metrics-loading" colSpan={6} data-label="Metrics">Loading metrics…</td>
  const amount = (value: number | string | null | undefined) => value == null ? '—' : new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(Number(value))
  const unit = data.activity.volumeUnitLabel ?? 'pages'
  return <><td className="workload-number" data-label="Hours">{amount(data.workedHours)}<small>hours{data.missingHoursRecordCount ? ` · ${data.missingHoursRecordCount} missing` : ''}</small></td><td className="workload-number" data-label="Translated">{amount(data.translatedVolume)}<small>{unit}</small></td><td className="workload-number" data-label="Remaining">{amount(data.latestEstimate?.remainingVolume)}<small>{unit}</small></td><td className="workload-number" data-label="Estimated total">{amount(data.latestEstimate?.estimatedTotalVolume)}<small>{unit}</small></td><td className="workload-number" data-label="Rework">{amount(data.reworkVolume)}<small>{unit}</small></td><td className="workload-number" data-label="Reporting">{data.workRecordCount}<small>{data.reportingTranslatorCount} {data.reportingTranslatorCount === 1 ? 'contributor' : 'contributors'}</small><small>Last: {data.lastRecordDate ?? '—'}</small><small>Week: {data.latestEstimate?.weekStartDate ?? '—'}</small></td></>
}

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

export function ProjectManagerDashboardPage() {
  const { projects: managerProjects, reload: reloadProjects } = useManagerProjects()
  const [translators, setTranslators] = useState<ManagerTranslator[]>([])
  const [chiefEditors, setChiefEditors] = useState<ManagerChiefEditorOption[]>([])
  const [chiefEditorError, setChiefEditorError] = useState('')
  const [assignments, setAssignments] = useState<ManagerAssignment[]>([])
  const [selectedProject, setSelectedProject] = useState('')
  const [section, setSection] = useState('workload')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [translatorFilter, setTranslatorFilter] = useState('')
  const [editorQuery, setEditorQuery] = useState('')
  const [editorFilter, setEditorFilter] = useState('')
  const [staffingFilter, setStaffingFilter] = useState('')
  const [page, setPage] = useState(0)
  useEffect(() => { setPage(0) }, [selectedProject, query, statusFilter, translatorFilter])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sessionExpired, setSessionExpired] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [replacement, setReplacement] = useState<Record<number, number>>({})
  const [saving, setSaving] = useState<number | null>(null)
  const { retry: refreshSession } = useAuth()

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')
    setChiefEditorError('')
    setSessionExpired(false)
    try {
      const [data, editors] = await Promise.all([
        projectManagerApi.dashboard(),
        projectManagerApi.chiefEditors().catch(() => { setChiefEditorError('Chief editors could not be loaded. Retry to edit editorial assignments.'); return [] }),
      ])
      setTranslators(data.translators)
      setChiefEditors(editors)
      setAssignments(data.assignments)
      setHasLoaded(true)

    } catch (caught) {
      setError(dashboardError(caught))
      setSessionExpired(caught instanceof ApiError && caught.status === 401)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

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

  const projects = [...new Set(assignments.map((assignment) => assignment.projectName))]
  const visibleAssignments = assignments.filter((a) => (!selectedProject || a.projectName === selectedProject)
    && (!statusFilter || a.status === statusFilter)
    && (!translatorFilter || a.translators.some((t) => String(t.translatorId) === translatorFilter))
    && `${a.activityNumber} ${a.activityName} ${a.projectName}`.toLowerCase().includes(query.trim().toLowerCase()))
  const pageCount = Math.max(1, Math.ceil(visibleAssignments.length / 10))
  const safePage = Math.min(page, pageCount - 1)
  const pageAssignments = visibleAssignments.slice(safePage * 10, safePage * 10 + 10)
  const filteredProjects = managerProjects.filter((p) => p.name.toLowerCase().includes(editorQuery.trim().toLowerCase())
    && (!editorFilter || String(p.responsibleChiefEditorId) === editorFilter || p.additionalChiefEditors?.some((e) => String(e.id) === editorFilter))
    && (!staffingFilter || (staffingFilter === 'missing' ? !p.responsibleChiefEditorId : Boolean(p.responsibleChiefEditorId))))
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

  return (
    <WorkspaceLayout
      role="PROJECT_MANAGER"
      title="Staffing"
      navItems={managerNavigation(managerProjects)}
    >
      <div className="workspace-content">
        <section className="workspace-hero">
          <div><h1>Staffing</h1><p>Review translator workload, replace a responsible translator, and manage which Chief Editor checks each project.</p></div>
        </section>
        {error && <section className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" type="button" onClick={handleErrorAction}>{sessionExpired ? 'Sign in again' : <><RefreshCw size={16} aria-hidden="true" /> Retry</>}</button></section>}
        {message && <p className="manager-message" role="status">{message}</p>}
        {!hasLoaded && loading && <section className="feature-card" aria-busy="true">Loading staffing data…</section>}
        <div className="staffing-switch" role="group" aria-label="Staffing section">
          <button type="button" aria-pressed={section === 'workload'} onClick={() => setSection('workload')}>Current workload <span>{assignments.length}</span></button>
          <button type="button" aria-pressed={section === 'editors'} onClick={() => setSection('editors')}>Chief editors <span>{chiefEditors.length}</span></button>
          <button type="button" aria-pressed={section === 'availability'} onClick={() => setSection('availability')}>Translator availability <span>{translators.length}</span></button>
        </div>
        {hasLoaded && <>
          <section hidden={section !== 'availability'} className="profile-card" aria-labelledby="availability-title">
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
          <section hidden={section !== 'editors'} className="profile-card manager-workload" aria-labelledby="chief-editors-title">
            <div className="profile-card__heading">
              <span className="profile-card__icon" aria-hidden="true"><PenLine size={20} /></span>
              <div><h2 id="chief-editors-title">Chief editors</h2><p>One responsible Chief Editor receives each project's submitted versions. Additional editors support checking without replacing that person. Review load counts open versions currently assigned to the editor.</p></div>
            </div>
            {chiefEditorError && <p className="manager-form-error" role="alert">{chiefEditorError}</p>}
            {chiefEditors.length === 0 ? <p className="manager-empty">No active Chief Editor accounts were found. Ask an administrator to add one.</p> : <>
              <div className="manager-people manager-editor-cards">
                {chiefEditors.map((editor) => <article className="manager-person" key={editor.id}>
                  <span className="user-chip__avatar" aria-hidden="true">{editor.initials}</span>
                  <strong>{editor.name}</strong>
                  <span className="manager-status">{editor.responsibleProjectCount} responsible</span>
                  <small>{editor.assignedProjectCount} assigned {editor.assignedProjectCount === 1 ? 'project' : 'projects'} · {editor.openReviewCount} open {editor.openReviewCount === 1 ? 'review' : 'reviews'}</small>
                </article>)}
              </div>
              <div className="staffing-filters"><label>Search projects<input type="search" placeholder="Project name" value={editorQuery} onChange={(e) => setEditorQuery(e.target.value)} /></label><label>Chief Editor<select value={editorFilter} onChange={(e) => setEditorFilter(e.target.value)}><option value="">All editors</option>{chiefEditors.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label><label>Assignment<select value={staffingFilter} onChange={(e) => setStaffingFilter(e.target.value)}><option value="">All projects</option><option value="missing">Missing responsible editor</option><option value="assigned">Responsible editor assigned</option></select></label><button type="button" className="button button--secondary" onClick={() => { setEditorQuery(''); setEditorFilter(''); setStaffingFilter('') }}>Clear filters</button></div>
              <p role="status">{filteredProjects.length} of {managerProjects.length} projects</p>
              {filteredProjects.length === 0 ? <p>No projects match these filters.</p> : <ManagerEditorStaffing editors={chiefEditors} onSaved={async () => { await Promise.all([reloadProjects(), load(false)]) }} projects={filteredProjects} />}
            </>}
          </section>
          {section === 'workload' && <section className="profile-card manager-workload" aria-labelledby="workload-title">
            <div className="profile-card__heading"><div><h2 id="workload-title">Current workload</h2><p>Reported work across your assigned activities. — means no data. Estimates are snapshots; reported volume may include overlapping work.</p></div></div>
            <div className="staffing-filters"><label>Search activities<input type="search" placeholder="Number, activity or project" value={query} onChange={(e) => setQuery(e.target.value)} /></label><label>Project<select value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)}><option value="">All projects</option>{projects.map((p) => <option key={p}>{p}</option>)}</select></label><label>Status<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All statuses</option>{[...new Set(assignments.map((a) => a.status))].sort().map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ').toLowerCase()}</option>)}</select></label><label>Translator<select value={translatorFilter} onChange={(e) => setTranslatorFilter(e.target.value)}><option value="">All translators</option>{translators.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><button className="button button--secondary" type="button" onClick={() => { setQuery(''); setSelectedProject(''); setStatusFilter(''); setTranslatorFilter('') }}>Clear filters</button></div>
            <div className="workload-pagination"><span role="status">{visibleAssignments.length} of {assignments.length} activities · {new Set(visibleAssignments.map((a) => a.projectId)).size} projects · {new Set(visibleAssignments.flatMap((a) => a.translators.map((t) => t.translatorId))).size} translators</span><div><button type="button" className="button button--secondary button--compact" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button><span>{safePage + 1} / {pageCount}</span><button type="button" className="button button--secondary button--compact" disabled={safePage + 1 >= pageCount} onClick={() => setPage(safePage + 1)}>Next</button></div></div>
            {visibleAssignments.length === 0 ? <p className="manager-empty">No activities match these filters.</p> : <div className="record-table-wrapper"><table className="record-table manager-workload-table"><thead><tr><th>Activity</th><th>Project</th><th>Status</th><th>Assigned translators</th><th>Hours</th><th>Translated</th><th>Remaining</th><th>Estimated total</th><th>Rework</th><th>Reporting</th><th>Replace responsible</th></tr></thead><tbody>
              {pageAssignments.map((assignment) => {
                const candidates = replacementOptions(assignment)
                const responsible = assignment.translators.find((translator) => translator.responsible)
                return <tr key={assignment.activityId}>
                  <td data-label="Activity"><strong>{assignment.activityNumber}</strong><span className="manager-table-copy">{assignment.activityName}</span><Link className="manager-text-button" to={`/project-manager/projects/${assignment.projectId}/activities/${assignment.activityId}`}>Manage team</Link></td>
                  <td data-label="Project"><span className="manager-table-copy">{assignment.projectName}</span></td>
                  <td data-label="Status"><span className="manager-status-chip">{assignment.status.replaceAll('_', ' ').toLowerCase()}</span></td>
                  <td data-label="Assigned translators">
                    <details className="manager-assigned-translators">
                      <summary aria-label={`${assignment.translators.length} assigned translators`}>
                        <strong>{assignment.translators.length}</strong>
                        <span>{assignment.translators.length === 1 ? 'translator' : 'translators'}</span>
                        <ChevronDown size={15} aria-hidden="true" />
                      </summary>
                      {assignment.translators.length === 0
                        ? <span className="manager-assigned-translators__empty">No assigned translators</span>
                        : <div className="manager-assigned-translators__list">{assignment.translators.map((translator) => <span key={translator.translatorId}>{translator.translatorName}<small>{translator.responsible ? 'Responsible' : 'Supporting'}</small></span>)}</div>}
                    </details>
                  </td>
                  <WorkloadMetrics activityId={assignment.activityId} />
                  <td data-label="Replace responsible">{responsible ? <div className="manager-replace"><select aria-label={`Replacement for ${assignment.activityNumber}`} aria-describedby={`replacement-help-${assignment.activityId}`} value={replacement[assignment.activityId] ?? ''} disabled={saving === assignment.activityId} onChange={(event) => setReplacement((current) => ({ ...current, [assignment.activityId]: Number(event.target.value) }))}><option value="">Choose a translator</option>{candidates.map((person) => <option key={person.id} value={person.id}>{person.name}{person.available ? '' : ' · supporting'}</option>)}</select><button className="button button--secondary button--compact" disabled={!replacement[assignment.activityId] || saving === assignment.activityId} onClick={() => void replace(assignment)} type="button">{saving === assignment.activityId ? 'Saving…' : 'Replace'}</button>{candidates.length === 0 && <small className="manager-no-options">No available or supporting translator can replace this person. The current assignment stays active.</small>}<small id={`replacement-help-${assignment.activityId}`} className="manager-replace__help">Choose someone available, or promote a supporting translator on this activity.</small></div> : <span className="manager-supporting">No responsible translator assigned</span>}</td>
                </tr>
              })}
            </tbody></table></div>}
          </section>}
        </>}
      </div>
    </WorkspaceLayout>
  )
}
