import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowRight, CalendarClock, Check, ClipboardList, RefreshCw, Search, SlidersHorizontal, UsersRound, X } from 'lucide-react'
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
  const [availabilityQuery, setAvailabilityQuery] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState<'' | 'available' | 'busy' | 'overlap'>('')
  const [availabilityFilterOpen, setAvailabilityFilterOpen] = useState(false)
  const availabilityFilterAnchor = useRef<HTMLDivElement>(null)
  const [draftProjectId, setDraftProjectId] = useState('')
  const [draftActivityId, setDraftActivityId] = useState('')
  const [draftActivityQuery, setDraftActivityQuery] = useState('')
  const [draftTranslatorQuery, setDraftTranslatorQuery] = useState('')
  const [draftAvailabilityFilter, setDraftAvailabilityFilter] = useState<'' | 'available' | 'busy' | 'overlap'>('')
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
  const selected = assignments.find((item) => item.activityId === selectedId) ?? visible[0] ?? assignments[0]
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
    if (!availabilityFilterOpen) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setAvailabilityFilterOpen(false) }
    const onPointerDown = (event: PointerEvent) => {
      if (!availabilityFilterAnchor.current?.contains(event.target as Node)) setAvailabilityFilterOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [availabilityFilterOpen])
  useEffect(() => {
    if (!selectedActivityId) return
    const row = document.getElementById(`staffing-activity-${selectedActivityId}`)
    if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
  }, [selectedActivityId, assignments.length])

  const highPriorityCount = visible.filter((item) => riskFor(item.activityId)?.severity === 'HIGH').length
  const projectNames = [...new Set(assignments.map((item) => item.projectName))]
  const setFilter = (key: string, value: string) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'activity') next.delete('activity')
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
  const draftProjectActivities = assignments.filter((item) => (
    !draftProjectId || String(item.projectId) === draftProjectId
  ))
  const normalizedDraftActivityQuery = draftActivityQuery.trim().toLowerCase()
  const draftActivityChoices = draftProjectActivities.filter((item) => (
    !normalizedDraftActivityQuery
    || `${item.activityNumber} ${item.activityName}`.toLowerCase().includes(normalizedDraftActivityQuery)
  ))
  const activeAvailabilityFilterCount = Number(Boolean(availabilityQuery.trim())) + Number(Boolean(availabilityFilter))
  const availabilityFilterLabel = availabilityFilter === 'available'
    ? 'Available now'
    : availabilityFilter === 'busy'
      ? 'Has open assignments'
      : availabilityFilter === 'overlap'
        ? 'Overlaps this activity'
        : ''

  const openAvailabilityFilters = () => {
    const fallbackProject = selected?.projectId
      ? String(selected.projectId)
      : availabilityProjects[0] ? String(availabilityProjects[0].id) : ''
    const nextProject = selected?.projectId ? String(selected.projectId) : fallbackProject
    const firstActivity = assignments.find((item) => String(item.projectId) === nextProject)
    setDraftProjectId(nextProject)
    setDraftActivityId(String(selected?.activityId ?? firstActivity?.activityId ?? ''))
    setDraftActivityQuery('')
    setDraftTranslatorQuery(availabilityQuery)
    setDraftAvailabilityFilter(availabilityFilter)
    setAvailabilityFilterOpen(true)
  }

  const changeDraftProject = (projectId: string) => {
    setDraftProjectId(projectId)
    setDraftActivityQuery('')
    const first = assignments.find((item) => String(item.projectId) === projectId)
    setDraftActivityId(String(first?.activityId ?? ''))
  }

  const resetAvailabilityFilters = () => {
    setDraftTranslatorQuery('')
    setDraftAvailabilityFilter('')
    setDraftActivityQuery('')
    setDraftProjectId(selected?.projectId ? String(selected.projectId) : '')
    setDraftActivityId(String(selected?.activityId ?? ''))
  }

  const applyAvailabilityFilters = () => {
    setAvailabilityQuery(draftTranslatorQuery)
    setAvailabilityFilter(draftAvailabilityFilter)
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('view', 'availability')
      if (draftActivityId) next.set('activity', draftActivityId)
      return next
    })
    setAvailabilityFilterOpen(false)
  }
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

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Staffing" navItems={managerNavigation(projects)}>
    <PageTemplate
      breadcrumb={[
        { label: 'Command center', to: '/project-manager' },
        { label: 'Staffing' },
      ]}
      actions={view === 'availability' ? (
            <div className="staffing-filter-anchor" ref={availabilityFilterAnchor}>
              <button aria-controls="staffing-availability-filters" aria-expanded={availabilityFilterOpen} className="button button--secondary staffing-filter-trigger" onClick={openAvailabilityFilters} type="button">
                <SlidersHorizontal aria-hidden="true" size={17} /> Filters
                {activeAvailabilityFilterCount > 0 && <span className="staffing-filter-count">{activeAvailabilityFilterCount}</span>}
              </button>
              {availabilityFilterOpen && (
                <form
                  aria-labelledby="staffing-filter-title"
                  className="staffing-filter-popover"
                  id="staffing-availability-filters"
                  onSubmit={(event) => { event.preventDefault(); applyAvailabilityFilters() }}
                >
                  <header className="staffing-filter-popover__head">
                    <div>
                      <strong id="staffing-filter-title">Availability filters</strong>
                      <small>Project → activity → translators</small>
                    </div>
                    <button aria-label="Close filters" className="staffing-filter-close" onClick={() => setAvailabilityFilterOpen(false)} type="button"><X aria-hidden="true" size={17} /></button>
                  </header>

                  <div className="staffing-filter-popover__body">
                    <section className="staffing-filter-step">
                      <div className="staffing-filter-step__head">
                        <span>1</span>
                        <div><h3>Project</h3><p>Choose the project first.</p></div>
                      </div>
                      <select aria-label="Project" onChange={(event) => changeDraftProject(event.target.value)} value={draftProjectId}>
                        {availabilityProjects.length === 0 && <option value="">No projects</option>}
                        {availabilityProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                      </select>
                    </section>

                    <section className="staffing-filter-step">
                      <div className="staffing-filter-step__head">
                        <span>2</span>
                        <div><h3>Activity</h3><p>Search inside the selected project.</p></div>
                      </div>
                      <span className="filter-search staffing-filter-search">
                        <Search aria-hidden="true" size={17} />
                        <input aria-label="Search activity" onChange={(event) => setDraftActivityQuery(event.target.value)} placeholder="Number or name" type="search" value={draftActivityQuery} />
                      </span>
                      <div aria-label="Activities in selected project" className="staffing-filter-activities" role="radiogroup">
                        {draftActivityChoices.length === 0 ? (
                          <p className="manager-empty">No activity matches.</p>
                        ) : draftActivityChoices.map((item) => {
                          const isSelected = String(item.activityId) === draftActivityId
                          return (
                            <button
                              aria-checked={isSelected}
                              className={`staffing-filter-activity${isSelected ? ' is-selected' : ''}`}
                              key={item.activityId}
                              onClick={() => setDraftActivityId(String(item.activityId))}
                              role="radio"
                              type="button"
                            >
                              <span>
                                <strong>{item.activityNumber} · {item.activityName}</strong>
                                <small>{item.status.replaceAll('_', ' ').toLowerCase()}</small>
                              </span>
                              {isSelected && <Check aria-hidden="true" size={16} />}
                            </button>
                          )
                        })}
                      </div>
                    </section>

                    <section className="staffing-filter-step">
                      <div className="staffing-filter-step__head">
                        <span>3</span>
                        <div><h3>Translators</h3><p>Filter the availability table.</p></div>
                      </div>
                      <label className="staffing-filter-field">Search translator
                        <span className="filter-search">
                          <Search aria-hidden="true" size={17} />
                          <input aria-label="Search translator" onChange={(event) => setDraftTranslatorQuery(event.target.value)} placeholder="Name" type="search" value={draftTranslatorQuery} />
                        </span>
                      </label>
                      <label className="staffing-filter-field">Availability
                        <select onChange={(event) => setDraftAvailabilityFilter(event.target.value as typeof draftAvailabilityFilter)} value={draftAvailabilityFilter}>
                          <option value="">All translators</option>
                          <option value="available">Available now</option>
                          <option value="busy">Has open assignments</option>
                          <option value="overlap">Overlaps this activity</option>
                        </select>
                      </label>
                    </section>
                  </div>

                  <div className="staffing-filter-popover__actions">
                    <button className="button button--ghost button--compact" onClick={resetAvailabilityFilters} type="button">Clear</button>
                    <button className="button button--primary button--compact" disabled={!draftActivityId} type="submit">Apply filters</button>
                  </div>
                </form>
              )}
            </div>
      ) : undefined}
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
          <div className="manager-decision-filters">
            <label><span className="sr-only">Choose a project first</span><select aria-label="Choose a project first" value={project} onChange={(event) => setFilter('project', event.target.value)}><option value="">All projects</option>{projectNames.map((name) => <option key={name}>{name}</option>)}</select></label>
            <label><Search size={17} aria-hidden="true" /><span className="sr-only">Search activities</span><input type="search" placeholder="Number or name" value={query} onChange={(event) => setFilter('q', event.target.value)} /></label>
            <label><span className="sr-only">Filter by status</span><select aria-label="Filter activities by status" value={statusFilter} onChange={(event) => setFilter('status', event.target.value)}><option value="">All statuses</option>{(Object.entries(activityStatusLabels) as [ActivityStatus, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label><span className="sr-only">Filter by priority</span><select value={riskFilter} onChange={(event) => setFilter('risk', event.target.value)}><option value="">All priorities</option><option value="high">High priority</option><option value="watch">Watch</option><option value="none">No flag</option></select></label>
          </div>
          {visible.length === 0 ? <p>No activities match your filters.</p> : <div className="manager-decision-rows">{visible.map((item) => {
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
          <div className="staffing-availability-summary">
            <div className="staffing-availability-summary__context">
              <span>Availability comparison</span>
              {selected ? (
                <>
                  <strong>{selected.activityNumber} · {selected.activityName}</strong>
                  <small>{selectedActivity?.startDate && selectedActivity?.dueDate
                    ? `${formatDate(selectedActivity.startDate)} – ${formatDate(selectedActivity.dueDate)}`
                    : 'Planned dates not set'}</small>
                </>
              ) : (
                <strong>No activity selected</strong>
              )}
              <small>{visibleAvailability.length} of {availabilityRows.length} translators shown</small>
            </div>
            <div className="staffing-availability-summary__filters">
              {availabilityQuery.trim() && (
                <span className="staffing-filter-chip">Translator: {availabilityQuery.trim()}<button aria-label="Clear translator search" onClick={() => setAvailabilityQuery('')} type="button">×</button></span>
              )}
              {availabilityFilter && (
                <span className="staffing-filter-chip">Availability: {availabilityFilterLabel}<button aria-label="Clear availability filter" onClick={() => setAvailabilityFilter('')} type="button">×</button></span>
              )}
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
                  const status = conflicts.length > 0
                    ? { label: `${conflicts.length} overlapping ${conflicts.length === 1 ? 'assignment' : 'assignments'}`, tone: 'warning' }
                    : openAssignments.length === 0
                      ? { label: 'Available now', tone: 'positive' }
                      : selectedActivity?.startDate && selectedActivity?.dueDate
                        ? { label: supportingHere ? 'Supporting here · no other overlap' : 'No date overlap', tone: 'positive' }
                        : { label: 'No planned dates to compare', tone: 'neutral' }
                  return (
                    <tr key={person.id}>
                      <td><strong>{person.name}</strong>{supportingHere && <small>Supporting this activity</small>}</td>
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
