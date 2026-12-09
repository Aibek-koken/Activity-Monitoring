import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowRight, CalendarClock, ClipboardList, RefreshCw, Search, UsersRound } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useMutationFeedback } from '../components/Feedback'
import { PageTemplate } from '../components/PageTemplate'
import { StaffingUsersPanel } from '../components/StaffingUsersPanel'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ApiError, managerProgressApi, projectManagerApi, type ManagerAssignment, type ManagerTranslator, type ProblemActivity } from '../lib/api'
import type { ActivityStatus } from '../types/activity'
import type { ManagerActivityProgress } from '../types/manager-progress'
import { StatusBadge } from '../components/Presentation'
import { activityStatusLabels, formatDate, formatWeekRange } from '../lib/activity-format'
import { displayQuantity } from '../lib/work-presentation'

function loadError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) return 'Your session has expired. Sign in again to view staffing.'
  if (error instanceof ApiError && error.status === 403) return 'You do not have access to this manager workspace.'
  return 'Staffing could not be loaded. Check your connection and retry.'
}

function value(amount: number | string | null | undefined, unit: string) {
  return displayQuantity({ value: amount, unit })
}

const OPEN_STATUSES = new Set(['ASSIGNED', 'IN_PROGRESS', 'CORRECTION_REQUIRED', 'DRAFT'])

function rangesOverlap(startA?: string | null, dueA?: string | null, startB?: string | null, dueB?: string | null) {
  if (!startA || !dueA || !startB || !dueB) return false
  return startA <= dueB && startB <= dueA
}

export function ProjectManagerDashboardPage() {
  const navigate = useNavigate()
  const { projects, reload: reloadProjects } = useManagerProjects()
  const { notify, flash } = useMutationFeedback()
  const [params, setParams] = useSearchParams()
  const [assignments, setAssignments] = useState<ManagerAssignment[]>([])
  const [translators, setTranslators] = useState<ManagerTranslator[]>([])
  const [risks, setRisks] = useState<ProblemActivity[]>([])
  const [riskError, setRiskError] = useState(false)
  const [progress, setProgress] = useState<ManagerActivityProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [progressError, setProgressError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [saving, setSaving] = useState(false)
  const [candidateId, setCandidateId] = useState<number | null>(null)
  const [confirmingReplacement, setConfirmingReplacement] = useState(false)
  const [projectPickerOpen, setProjectPickerOpen] = useState(false)
  const [projectSearch, setProjectSearch] = useState('')
  const [availabilityQuery, setAvailabilityQuery] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState<'' | 'available' | 'busy' | 'overlap'>('')
  const [availabilityProjectId, setAvailabilityProjectId] = useState('')
  const [inspectedTranslatorId, setInspectedTranslatorId] = useState<number | null>(null)
  const [navigationTarget, setNavigationTarget] = useState<{ label: string; path: string } | null>(null)
  const query = params.get('q') ?? ''
  const viewParam = params.get('view') ?? 'assignments'
  const view = viewParam === 'availability' || viewParam === 'users' ? viewParam : 'assignments'
  const setView = (next: 'assignments' | 'availability' | 'users') => {
    setParams((current) => {
      const updated = new URLSearchParams(current)
      if (next === 'assignments') updated.delete('view')
      else updated.set('view', next)
      return updated
    })
  }
  const project = params.get('project') ?? ''
  const { retry: refreshSession } = useAuth()

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const [result, problemResult] = await Promise.all([projectManagerApi.dashboard(), projectManagerApi.problemActivities().catch(() => null)])
      if (problemResult) { setRisks(problemResult.activities); setRiskError(false) } else setRiskError(true)
      setAssignments(result.assignments)
      setTranslators(result.translators)
      setError('')
    } catch (caught) { setError(loadError(caught)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const selectedId = Number(params.get('activity'))
  const riskFilter = params.get('risk') ?? ''
  const statusFilter = params.get('status') ?? ''
  const riskFor = (activityId: number) => risks.find((item) => item.activityId === activityId)
  const visible = assignments
    .filter((item) => {
      const risk = riskFor(item.activityId)
      const matchesRisk = !riskFilter
        || (riskFilter === 'high' && risk?.severity === 'HIGH')
        || (riskFilter === 'watch' && risk?.severity === 'MEDIUM')
        || (riskFilter === 'none' && !risk)
      return (!project || item.projectName === project)
        && (!statusFilter || item.status === statusFilter)
        && matchesRisk
        && `${item.activityNumber} ${item.activityName} ${item.projectName}`.toLowerCase().includes(query.trim().toLowerCase())
    })
    .sort((a, b) => {
      const severity = Number(riskFor(b.activityId)?.severity === 'HIGH') - Number(riskFor(a.activityId)?.severity === 'HIGH')
      if (severity !== 0) return severity
      if (Boolean(riskFor(b.activityId)) !== Boolean(riskFor(a.activityId))) return Number(Boolean(riskFor(b.activityId))) - Number(Boolean(riskFor(a.activityId)))
      return a.activityNumber.localeCompare(b.activityNumber)
    })
  const datedAssignment = assignments.find((item) => projects.some((project) => project.activities.some(
    (activity) => activity.id === item.activityId && activity.startDate && activity.dueDate)))
  const selected = (view === 'availability' ? assignments.find((item) => item.activityId === selectedId) ?? datedAssignment : visible.find((item) => item.activityId === selectedId) ?? visible[0])
  const selectedActivityId = selected?.activityId
  useEffect(() => {
    if (!selectedActivityId) return
    let active = true
    setProgress(null)
    setProgressError('')
    void managerProgressApi.progress(selectedActivityId).then((result) => { if (active) setProgress(result) })
      .catch(() => { if (active) setProgressError('Progress could not be loaded. Retry to see reported work.') })
    return () => { active = false }
  }, [selectedActivityId])
  useEffect(() => { setCandidateId(null); setMessage(''); setActionError('') }, [selected?.activityId])
  useEffect(() => {
    if (!selectedActivityId) return
    const row = document.getElementById(`staffing-activity-${selectedActivityId}`)
    if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
  }, [selectedActivityId, assignments.length])

  const highPriorityCount = visible.filter((item) => riskFor(item.activityId)?.severity === 'HIGH').length
  const projectNames = [...new Set(assignments.map((item) => item.projectName))].sort((a, b) => a.localeCompare(b))
  const matchingProjects = projectNames.filter((name) => name.toLocaleLowerCase().includes(projectSearch.trim().toLocaleLowerCase()))
  const activeFilterCount = Number(Boolean(project)) + Number(Boolean(query)) + Number(Boolean(statusFilter)) + Number(Boolean(riskFilter))
  const setFilter = (key: string, value: string) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'activity') next.delete('activity')
      return next
    })
  }
  const clearAssignmentFilters = () => {
    setProjectSearch('')
    setProjectPickerOpen(false)
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const key of ['project', 'q', 'status', 'risk', 'activity']) next.delete(key)
      return next
    })
  }
  const selectedRisk = risks.find((item) => item.activityId === selected?.activityId)
  const responsible = selected?.translators.find((person) => person.responsible)
  const supportingIds = new Set(selected?.translators.filter((person) => !person.responsible).map((person) => person.translatorId))
  const candidates = translators.filter((person) => person.id !== responsible?.translatorId
    && (person.available || supportingIds.has(person.id))
    && (person.activeResponsibleCount ?? 0) < 5)
  const candidate = candidates.find((person) => person.id === candidateId)
  const otherWork = candidate ? assignments.filter((item) => item.activityId !== selected?.activityId
    && item.translators.some((person) => person.translatorId === candidate.id)) : []
  const activityDetails = new Map(projects.flatMap((project) => project.activities.map((activity) => [activity.id, activity])))
  const selectedActivity = selected ? activityDetails.get(selected.activityId) : undefined
  const conflictsFor = (translatorId: number) => assignments.filter((item) => (
    item.activityId !== selected?.activityId
    && OPEN_STATUSES.has(item.status)
    && item.translators.some((person) => person.translatorId === translatorId)
    && rangesOverlap(selectedActivity?.startDate, selectedActivity?.dueDate,
      activityDetails.get(item.activityId)?.startDate, activityDetails.get(item.activityId)?.dueDate)
  ))
  const candidateConflicts = candidate ? conflictsFor(candidate.id) : []
  const availabilityRows = [...translators]
    .sort((a, b) => {
      const aConflict = conflictsFor(a.id).length
      const bConflict = conflictsFor(b.id).length
      if (aConflict !== bConflict) return bConflict - aConflict
      return a.name.localeCompare(b.name)
    })
    .map((person) => {
      const conflicts = conflictsFor(person.id)
      const supportingHere = supportingIds.has(person.id)
      const openAssignments = assignments.filter((item) => OPEN_STATUSES.has(item.status)
        && item.translators.some((translator) => translator.translatorId === person.id))
      return { person, conflicts, supportingHere, openAssignments }
    })
  const inspectedTranslator = availabilityRows.find(({ person }) => person.id === inspectedTranslatorId)
  const inspectedAssignments = inspectedTranslator
    ? assignments.filter((item) => item.translators.some((person) => person.translatorId === inspectedTranslator.person.id))
    : []
  const normalizedAvailabilityQuery = availabilityQuery.trim().toLowerCase()
  const visibleAvailability = availabilityRows.filter(({ person, conflicts, openAssignments }) => {
    if (normalizedAvailabilityQuery && !person.name.toLowerCase().includes(normalizedAvailabilityQuery)) return false
    if (availabilityFilter === 'available') return openAssignments.length === 0
    if (availabilityFilter === 'busy') return openAssignments.length > 0
    if (availabilityFilter === 'overlap') return conflicts.length > 0
    return true
  })
  const availabilityProjects = [...new Map(assignments.map((item) => [item.projectId, item.projectName])).entries()]
    .map(([id, name]) => ({ id, name }))
  const activeAvailabilityProjectId = availabilityProjectId || (selected ? String(selected.projectId) : '')
  const availabilityProjectActivities = assignments.filter((item) => (
    !activeAvailabilityProjectId || String(item.projectId) === activeAvailabilityProjectId
  ))
  const changeAvailabilityProject = (projectId: string) => {
    setAvailabilityProjectId(projectId)
    const first = assignments.find((item) => String(item.projectId) === projectId)
    if (first) {
      setParams((current) => {
        const next = new URLSearchParams(current)
        next.set('view', 'availability')
        next.set('activity', String(first.activityId))
        return next
      })
    }
  }
  const clearAvailabilityFilters = () => {
    setAvailabilityQuery('')
    setAvailabilityFilter('')
  }
  useEffect(() => {
    if (selected?.projectId) setAvailabilityProjectId(String(selected.projectId))
  }, [selected?.projectId])
  const viewDescription = view === 'availability'
    ? 'Compare translator open assignments and planned-date overlaps against an activity before staffing.'
    : view === 'users'
      ? 'Manage Translator and Chief Editor accounts, assignments, status, and sign-in details.'
      : 'Choose an activity, compare a translator’s open-assignment load and other work, then make the replacement decision.'
  const replace = async () => {
    if (!selected || !candidate) return
    setSaving(true); setActionError(''); setMessage('')
    try {
      await projectManagerApi.replaceTranslator(selected.activityId, candidate.id)
      setConfirmingReplacement(false)
      setMessage(`${candidate.name} is now responsible for ${selected.activityNumber}. Existing work records were kept.`)
      notify({
        message: `Responsible translator replaced · ${selected.activityNumber} · ${candidate.name}`,
        tone: 'success',
        nextAction: { label: 'View assignment', to: `/project-manager/projects/${selected.projectId}/activities/${selected.activityId}/assignment` },
      })
      flash('staffing-decision', 'Replaced', 'complete')
      await load(false)
      setCandidateId(null)
    } catch (caught) {
      setActionError(caught instanceof ApiError && caught.message
        ? caught.message
        : 'The responsible translator could not be replaced. Check the connection and try again.')
    } finally { setSaving(false) }
  }

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Staffing" navItems={managerNavigation()}>
    <PageTemplate
      breadcrumb={[
        { label: 'Command center', to: '/project-manager' },
        { label: 'Staffing' },
      ]}
      description={viewDescription}
      title="Staffing"
    >
      <div className="staffing-view-tabs" role="tablist" aria-label="Staffing views">
        <button aria-controls="staffing-assignments-panel" aria-selected={view === 'assignments'} className={`staffing-view-tab${view === 'assignments' ? ' is-active' : ''}`} id="staffing-assignments-tab" onClick={() => setView('assignments')} role="tab" type="button">
          <ClipboardList aria-hidden="true" size={17} /> Assignments <span>{assignments.length}</span>
        </button>
        <button aria-controls="staffing-availability-panel" aria-selected={view === 'availability'} className={`staffing-view-tab${view === 'availability' ? ' is-active' : ''}`} id="staffing-availability-tab" onClick={() => setView('availability')} role="tab" type="button">
          <CalendarClock aria-hidden="true" size={17} /> Availability <span>{translators.length}</span>
        </button>
        <button aria-controls="staffing-users-panel" aria-selected={view === 'users'} className={`staffing-view-tab${view === 'users' ? ' is-active' : ''}`} id="staffing-users-tab" onClick={() => setView('users')} role="tab" type="button">
          <UsersRound aria-hidden="true" size={17} /> People
        </button>
      </div>

      {view === 'assignments' && <div id="staffing-decision" role="tabpanel" aria-labelledby="staffing-assignments-tab" aria-label="Assignment desk">
      {error && <div className="inline-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" type="button" onClick={() => { void refreshSession().then(() => load()) }}><RefreshCw size={16} /> Retry</button></div>}
      {message && <p className="manager-message" role="status">{message}</p>}
      {loading && <p role="status">Loading assignments…</p>}
      {!loading && !error && assignments.length === 0 && <div className="empty-state"><h2>No assigned activities</h2><p>Create an activity in Projects to start a team.</p><Link to="/project-manager/projects">Open projects</Link></div>}
      {!loading && assignments.length > 0 && <div className="manager-decision-layout">
        <section className="profile-card manager-decision-list" aria-label="Assigned activities">
          <div className="manager-decision-list__heading"><div><h2>Activities</h2><span>{visible.length} shown</span></div>{highPriorityCount > 0 && <span className="manager-decision-list__count">{highPriorityCount} high priority</span>}</div>
          <div className="staffing-assignment-filters">
            <div className="staffing-assignment-filters__top"><strong>Find an activity</strong>{activeFilterCount > 0 && <button type="button" onClick={clearAssignmentFilters}>Clear filters ({activeFilterCount})</button>}</div>
            <div className="staffing-project-picker">
              <span className="staffing-filter-label">Project</span>
              <button aria-expanded={projectPickerOpen} aria-controls="staffing-project-options" className="staffing-project-picker__trigger" onClick={() => setProjectPickerOpen((open) => !open)} type="button"><span>{project || 'All projects'}</span><span aria-hidden="true">▾</span></button>
              {projectPickerOpen && <div className="staffing-project-picker__menu" id="staffing-project-options">
                <label className="staffing-project-picker__search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search projects</span><input autoFocus aria-label="Search projects" onChange={(event) => setProjectSearch(event.target.value)} placeholder="Search projects by name" type="search" value={projectSearch} /></label>
                <div className="staffing-project-picker__options">
                  <button aria-current={!project ? 'true' : undefined} onClick={() => { setFilter('project', ''); setProjectPickerOpen(false) }} type="button">All projects <small>{assignments.length} activities</small></button>
                  {matchingProjects.map((name) => <button aria-current={project === name ? 'true' : undefined} key={name} onClick={() => { setFilter('project', name); setProjectPickerOpen(false) }} type="button">{name}<small>{assignments.filter((item) => item.projectName === name).length} activities</small></button>)}
                  {matchingProjects.length === 0 && <p role="status">No projects match this search.</p>}
                </div>
              </div>}
            </div>
            <label className="staffing-assignment-filters__search"><span className="staffing-filter-label">Activity number or name</span><span><Search size={16} aria-hidden="true" /><input type="search" placeholder="Search activities" value={query} onChange={(event) => setFilter('q', event.target.value)} /></span></label>
            <div className="staffing-assignment-filters__secondary">
              <label><span className="staffing-filter-label">Status</span><select aria-label="Filter activities by status" value={statusFilter} onChange={(event) => setFilter('status', event.target.value)}><option value="">All statuses</option>{(Object.entries(activityStatusLabels) as [ActivityStatus, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label><span className="staffing-filter-label">Priority</span><select aria-label="Filter by priority" value={riskFilter} onChange={(event) => setFilter('risk', event.target.value)}><option value="">All priorities</option><option value="high">High priority</option><option value="watch">Watch</option><option value="none">No flag</option></select></label>
            </div>
          </div>
          {visible.length === 0 ? <div className="staffing-assignment-empty"><p>No activities match these filters.</p><button type="button" onClick={clearAssignmentFilters}>Clear filters</button></div> : <div className="manager-decision-rows">{visible.map((item) => {
            const risk = riskFor(item.activityId)
            return <button className={`manager-decision-row${item.activityId === selected?.activityId ? ' is-selected' : ''}`} id={`staffing-activity-${item.activityId}`} type="button" key={item.activityId} onClick={() => setParams((current) => { const next = new URLSearchParams(current); next.set('activity', String(item.activityId)); return next })} aria-current={item.activityId === selected?.activityId ? 'true' : undefined}>
              <span>
                <span className="manager-decision-row__title"><strong>{item.activityNumber} · {item.activityName}</strong>{risk && <span className={`priority-chip priority-chip--${risk.severity.toLowerCase()}`}>{risk.severity === 'HIGH' ? 'High priority' : 'Watch'}</span>}</span>
                <small>{item.projectName}</small>
                <small>{item.translators.find((person) => person.responsible)?.translatorName ?? 'No responsible translator'}</small>
              </span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          })}</div>}
        </section>
        {selected && <div className="manager-decision-main">
          <section className="profile-card manager-decision-identity"><div className="manager-decision-identity__top"><div><p className="manager-context">{selected.projectName} / {selected.activityNumber}</p><h2>{selected.activityName}</h2></div><StatusBadge status={selected.status as ActivityStatus} /></div>{selectedRisk ? <div className="manager-decision-alert"><strong>{selectedRisk.severity === 'HIGH' ? 'High priority' : 'Watch'}</strong><ul>{selectedRisk.signals.map((signal) => <li key={signal.code}>{signal.message}</li>)}</ul></div> : riskError ? <p className="manager-decision-note">Risk flags could not be loaded. Open Monitoring to retry.</p> : <p className="manager-decision-note">No current risk flag for this activity.</p>}<div className="manager-decision-facts"><div><span>Responsible translator</span><strong>{responsible?.translatorName ?? 'Not assigned'}</strong></div><div><span>Supporting translators</span><strong>{selected.translators.filter((person) => !person.responsible).map((person) => person.translatorName).join(', ') || 'None'}</strong></div><div><span>Assigned</span><strong>{responsible?.assignedDate ? formatDate(responsible.assignedDate) : 'Not assigned'}</strong></div><div><span>Planned dates</span><strong>{(() => { const activity = projects.flatMap((item) => item.activities).find((item) => item.id === selected.activityId); return activity?.startDate && activity?.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Not set' })()}</strong></div></div><div className="manager-decision-links"><Link to={`/project-manager/projects/${selected.projectId}/activities/${selected.activityId}`}>Open activity page</Link><Link to={`/project-manager/projects/${selected.projectId}/activities/${selected.activityId}/assignment`}>Assignment details</Link></div></section>
          <section className="profile-card manager-decision-progress"><div className="manager-decision-list__heading"><h2>Reported work and estimate</h2><small>{progress?.latestEstimate ? `Latest estimate: ${formatWeekRange(progress.latestEstimate.weekStartDate)}` : 'No weekly estimate'}</small></div>{progressError ? <p role="alert">{progressError}</p> : !progress ? <p role="status">Loading reported work…</p> : <><div className="manager-decision-metrics"><div><span>Worked</span><strong>{value(progress.workedHours, 'hours')}</strong><small>{progress.missingHoursRecordCount} records without hours</small></div><div><span>Translated</span><strong>{value(progress.translatedVolume, progress.activity.volumeUnitLabel ?? 'pages')}</strong><small>Reported volume</small></div><div><span>Remaining</span><strong>{value(progress.latestEstimate?.remainingVolume, progress.activity.volumeUnitLabel ?? 'pages')}</strong><small>Estimate snapshot</small></div><div><span>Estimated total</span><strong>{value(progress.latestEstimate?.estimatedTotalVolume, progress.activity.volumeUnitLabel ?? 'pages')}</strong><small>Latest snapshot</small></div><div><span>Rework</span><strong>{value(progress.reworkVolume, 'pages')}</strong><small>Separate from translation</small></div></div><p className="manager-decision-note">{progress.workRecordCount} daily records · Last record {progress.lastRecordDate ? formatDate(progress.lastRecordDate) : 'not reported'}. Reported volume is not verified unique coverage.</p></>}</section>
          <section className="profile-card manager-decision-candidates"><div className="manager-decision-list__heading"><div><h2>Replace responsible translator</h2><p>Eligible people have no open assignment in your projects, or already support this activity, and have fewer than five active responsible activities. This does not include schedules or time off.</p></div></div>{!responsible ? <p>No responsible translator to replace. Assign the initial team from activity details.</p> : candidates.length === 0 ? <p>No eligible replacement is available from current assignments.</p> : <><div className="manager-candidate-list" role="group" aria-label="Replacement candidates">{candidates.map((person) => <button type="button" key={person.id} className={`manager-candidate${person.id === candidateId ? ' is-selected' : ''}`} aria-pressed={person.id === candidateId} onClick={() => setCandidateId(person.id)}><strong>{person.name}</strong><span>{person.openActivities} open {person.openActivities === 1 ? 'activity' : 'activities'} in your projects{supportingIds.has(person.id) ? ' · supporting here' : ''}{person.activeResponsibleCount != null ? ` · ${person.activeResponsibleCount}/5 responsible` : ''}{conflictsFor(person.id).length > 0
                    ? ` · ${conflictsFor(person.id).length} date conflict${conflictsFor(person.id).length === 1 ? '' : 's'}`
                    : selectedActivity?.startDate && selectedActivity?.dueDate ? ' · no date overlap' : ' · planned dates not set'}</span></button>)}</div>{candidate && <div className="manager-candidate-context"><h3>{candidate.name}’s other work</h3><p>{otherWork.length} other assigned {otherWork.length === 1 ? 'activity' : 'activities'} in your projects, including closed work</p>{otherWork.length ? <ul>{otherWork.map((item) => {
                const dates = activityDetails.get(item.activityId)
                const conflict = rangesOverlap(selectedActivity?.startDate, selectedActivity?.dueDate, dates?.startDate, dates?.dueDate)
                return <li key={item.activityId}><strong>{item.activityNumber} · {item.activityName}</strong><span>{item.projectName} · {item.translators.find((person) => person.translatorId === candidate.id)?.responsible ? 'Responsible' : 'Supporting'}{conflict && OPEN_STATUSES.has(item.status) ? ' · overlaps these dates' : ''}</span></li>
              })}</ul> : <p>No other assigned activity is shown in your projects.</p>}
              {candidateConflicts.length > 0 && <p className="manager-decision-alert" role="status"><strong>Schedule overlap</strong> · {candidate.name} is already assigned to {candidateConflicts.length} active {candidateConflicts.length === 1 ? 'activity' : 'activities'} with overlapping planned dates. The server still allows takeover when they already support this activity; review the dates before confirming.</p>}
              <button className="button button--primary" type="button" disabled={saving} onClick={() => { setActionError(''); setConfirmingReplacement(true) }}>{saving ? 'Replacing…' : `Replace with ${candidate.name}`}</button></div>}</>}</section>
        </div>}
      </div>}
      </div>}

      {view === 'availability' && (
        <section aria-labelledby="staffing-availability-tab" className="profile-card staffing-availability" id="staffing-availability-panel" role="tabpanel">
            <div className="staffing-section-head">
            <div>
              <h2 id="staffing-availability-title">Translator availability</h2>
              <p>Derived from planned activity dates in your projects. It is not a time-off calendar; use it to spot overlapping assignments before choosing a replacement.</p>
            </div>
          </div>
          <div className="staffing-availability-topfilters">
            <label>
              <span>Search translator</span>
              <span className="filter-search"><Search aria-hidden="true" size={17} /><input aria-label="Search translator" onChange={(event) => setAvailabilityQuery(event.target.value)} placeholder="Name" type="search" value={availabilityQuery} /></span>
            </label>
            <label>
              <span>Project</span>
              <select aria-label="Project" onChange={(event) => changeAvailabilityProject(event.target.value)} value={activeAvailabilityProjectId}>
                {availabilityProjects.length === 0 && <option value="">No projects</option>}
                {availabilityProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            <label>
              <span>Activity</span>
              <select aria-label="Activity" onChange={(event) => setParams((current) => { const next = new URLSearchParams(current); next.set('view', 'availability'); next.set('activity', event.target.value); return next })} value={selected?.activityId ?? ''}>
                {availabilityProjectActivities.length === 0 && <option value="">No activities</option>}
                {availabilityProjectActivities.map((item) => <option key={item.activityId} value={item.activityId}>{item.activityNumber} · {item.activityName}</option>)}
              </select>
            </label>
            <label>
              <span>Availability</span>
              <select aria-label="Availability" onChange={(event) => setAvailabilityFilter(event.target.value as typeof availabilityFilter)} value={availabilityFilter}>
                <option value="">All translators</option>
                <option value="available">Available now</option>
                <option value="busy">Has open assignments</option>
                <option value="overlap">Overlaps this activity</option>
              </select>
            </label>
            <button className="button button--secondary" onClick={clearAvailabilityFilters} type="button">Clear filters</button>
          </div>
          <div className="staffing-availability-summary">
            <div className="staffing-availability-summary__context">
              <span>Availability comparison</span>
              {selected ? (
                <>
                  <strong>{selected.activityNumber} · {selected.activityName}</strong>
                  <small>{selectedActivity?.startDate && selectedActivity?.dueDate
                    ? `${formatDate(selectedActivity.startDate)} – ${formatDate(selectedActivity.dueDate)}`
                    : 'This activity has no planned dates. Choose an activity with dates to compare overlaps.'}</small>
                  {selected && (!selectedActivity?.startDate || !selectedActivity?.dueDate) && <button className="availability-set-dates" onClick={() => setNavigationTarget({ label: `${selected.activityNumber} activity editor`, path: `/project-manager/projects/${selected.projectId}/activities/${selected.activityId}/edit` })} type="button">Set planned dates</button>}
                </>
              ) : (
                <strong>No activity selected</strong>
              )}
              <small>{visibleAvailability.length} of {availabilityRows.length} translators shown</small>
            </div>
          </div>
          <div className="record-table-wrapper">
            <table className="record-table monitoring-table availability-table">
              <thead>
                <tr><th>Translator</th><th>Open assignments</th><th>Latest planned due date</th><th>Against this activity</th></tr>
              </thead>
              <tbody>
                {visibleAvailability.map(({ person, conflicts, openAssignments, supportingHere }) => {
                  const dueDates = openAssignments
                    .map((item) => activityDetails.get(item.activityId)?.dueDate)
                    .filter((date): date is string => Boolean(date))
                    .sort()
                  const latestDue = dueDates[dueDates.length - 1]
                  const hasUndatedWork = openAssignments.some((item) => {
                    const activity = activityDetails.get(item.activityId)
                    return !activity?.startDate || !activity?.dueDate
                  })
                  const status = conflicts.length > 0
                    ? { label: `${conflicts.length} overlapping ${conflicts.length === 1 ? 'assignment' : 'assignments'}`, tone: 'warning' }
                    : openAssignments.length === 0
                      ? { label: 'Available now', tone: 'positive' }
                      : selectedActivity?.startDate && selectedActivity?.dueDate
                        ? hasUndatedWork
                          ? { label: 'Some work has no planned dates', tone: 'neutral' }
                          : { label: supportingHere ? 'Supporting here · no other overlap' : 'No date overlap', tone: 'positive' }
                        : { label: 'No planned dates to compare', tone: 'neutral' }
                  return (
                    <tr key={person.id}>
                      <td><button className="availability-person-button" onClick={() => setInspectedTranslatorId(person.id)} type="button">{person.name}</button>{supportingHere && <small>Supporting this activity</small>}</td>
                      <td>{openAssignments.length === 0 ? <span className="monitoring-muted">None</span> : openAssignments.length}</td>
                      <td>{latestDue ? formatDate(latestDue) : <span className="monitoring-muted">Not set</span>}</td>
                      <td><span className={`availability-chip availability-chip--${status.tone}`}>{status.label}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {visibleAvailability.length === 0 && <p className="manager-empty">No translator matches these filters.</p>}
        </section>
      )}

      {inspectedTranslator && (
        <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setInspectedTranslatorId(null) }}>
          <section aria-labelledby="translator-work-title" aria-modal="true" className="notification-dialog translator-work-dialog" role="dialog">
            <header>
              <div><h2 id="translator-work-title">{inspectedTranslator.person.name}</h2><p>Translator · {inspectedTranslator.openAssignments.length} open {inspectedTranslator.openAssignments.length === 1 ? 'assignment' : 'assignments'} in your projects</p></div>
              <button aria-label="Close translator details" onClick={() => setInspectedTranslatorId(null)} type="button">×</button>
            </header>
            <p className="translator-work-intro">Assigned projects and activities are listed below. Planned dates show the assignment window; missing dates mean the activity has no schedule to compare.</p>
            {inspectedAssignments.length === 0 ? <p>No assigned activities in your projects.</p> : (
              <div className="translator-work-list">{inspectedAssignments.map((item) => {
                const activity = activityDetails.get(item.activityId)
                const role = item.translators.find((person) => person.translatorId === inspectedTranslator.person.id)?.responsible ? 'Responsible' : 'Supporting'
                return <article className="translator-work-item" key={item.activityId}>
                  <div><strong>{item.activityNumber} · {item.activityName}</strong><span>{item.projectName} · {role} · {activityStatusLabels[item.status as ActivityStatus] ?? item.status}</span><small>{activity?.startDate && activity?.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Planned dates not set'}</small></div>
                  <div className="translator-work-links">
                    <button className="button button--secondary button--compact" onClick={() => setNavigationTarget({ label: `${item.projectName} project`, path: `/project-manager/projects/${item.projectId}` })} type="button">View project</button>
                    <button className="button button--secondary button--compact" onClick={() => setNavigationTarget({ label: `${item.activityNumber} activity`, path: `/project-manager/projects/${item.projectId}/activities/${item.activityId}` })} type="button">View activity</button>
                  </div>
                </article>
              })}</div>
            )}
          </section>
        </div>
      )}
      {navigationTarget && (
        <div className="notification-dialog-backdrop">
          <section aria-labelledby="translator-navigation-title" aria-modal="true" className="notification-dialog" role="dialog">
            <header><h2 id="translator-navigation-title">Go to another page?</h2><button aria-label="Stay on staffing" onClick={() => setNavigationTarget(null)} type="button">×</button></header>
            <p>You will leave Staffing and open the {navigationTarget.label} page.</p>
            <div className="notification-dialog__actions"><button className="button button--secondary" onClick={() => setNavigationTarget(null)} type="button">Stay here</button><button className="button button--primary" onClick={() => navigate(navigationTarget.path)} type="button">Open page</button></div>
          </section>
        </div>
      )}

      {view === 'users' && (
        <div aria-labelledby="staffing-users-tab" id="staffing-users-panel" role="tabpanel">
          <StaffingUsersPanel onChanged={async () => { await Promise.all([load(false), reloadProjects()]) }} projects={projects} />
        </div>
      )}
      {confirmingReplacement && candidate && selected && (
        <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmingReplacement(false) }}>
          <section aria-modal="true" aria-labelledby="replace-title" className="notification-dialog" role="dialog">
            <header><h2 id="replace-title">Replace the responsible translator?</h2><button aria-label="Cancel replacement" onClick={() => setConfirmingReplacement(false)} type="button">×</button></header>
            <p>{candidate.name} becomes responsible for {selected.activityNumber} · {selected.activityName}. Existing work records are kept.</p>
            <p>This action creates assignment history and cannot be undone in the interface.</p>
            {actionError && <p className="form-alert" role="alert">{actionError}</p>}
            <div className="notification-dialog__actions">
              <button className="button button--secondary" onClick={() => setConfirmingReplacement(false)} type="button">Keep current translator</button>
              <button className="button button--primary" disabled={saving} onClick={() => void replace()} type="button">{saving ? 'Replacing…' : 'Confirm replacement'}</button>
            </div>
          </section>
        </div>
      )}
    </PageTemplate>
  </WorkspaceLayout>
}
