import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertCircle, ArrowRight, RefreshCw, Search } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ApiError, managerProgressApi, projectManagerApi, type ManagerAssignment, type ManagerTranslator, type ProblemActivity } from '../lib/api'
import type { ManagerActivityProgress } from '../types/manager-progress'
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

export function ProjectManagerDashboardPage() {
  const { projects } = useManagerProjects()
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
  const [saving, setSaving] = useState(false)
  const [candidateId, setCandidateId] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [project, setProject] = useState('')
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
  const selected = assignments.find((item) => item.activityId === selectedId) ?? assignments[0]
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
  useEffect(() => { setCandidateId(null); setMessage('') }, [selected?.activityId])

  const visible = assignments.filter((item) => (!project || item.projectName === project)
    && `${item.activityNumber} ${item.activityName} ${item.projectName}`.toLowerCase().includes(query.trim().toLowerCase()))
  const projectNames = [...new Set(assignments.map((item) => item.projectName))]
  const selectedRisk = risks.find((item) => item.activityId === selected?.activityId)
  const responsible = selected?.translators.find((person) => person.responsible)
  const supportingIds = new Set(selected?.translators.filter((person) => !person.responsible).map((person) => person.translatorId))
  const candidates = translators.filter((person) => person.id !== responsible?.translatorId && (person.available || supportingIds.has(person.id)))
  const candidate = candidates.find((person) => person.id === candidateId)
  const otherWork = candidate ? assignments.filter((item) => item.activityId !== selected?.activityId
    && item.translators.some((person) => person.translatorId === candidate.id)) : []

  const replace = async () => {
    if (!selected || !candidate) return
    setSaving(true); setError(''); setMessage('')
    try {
      await projectManagerApi.replaceTranslator(selected.activityId, candidate.id)
      setMessage(`${candidate.name} is now responsible for ${selected.activityNumber}. Existing work records were kept.`)
      await load(false)
      setCandidateId(null)
    } catch (caught) { setError(loadError(caught)) }
    finally { setSaving(false) }
  }

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Staffing" navItems={managerNavigation(projects)}>
    <div className="workspace-content manager-command">
      <section className="workspace-hero"><div><h1>Staffing desk</h1><p>Choose an activity, compare a translator’s current work, then make the assignment decision.</p></div><Link className="button button--secondary" to="/project-manager">View risks</Link></section>
      {error && <div className="inline-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" type="button" onClick={() => { void refreshSession().then(() => load()) }}><RefreshCw size={16} /> Retry</button></div>}
      {message && <p className="manager-message" role="status">{message}</p>}
      {loading && <p role="status">Loading assignments…</p>}
      {!loading && !error && assignments.length === 0 && <div className="empty-state"><h2>No assigned activities</h2><p>Create an activity in Projects to start a team.</p><Link to="/project-manager/projects">Open projects</Link></div>}
      {!loading && assignments.length > 0 && <div className="manager-decision-layout">
        <section className="profile-card manager-decision-list" aria-label="Assigned activities">
          <div className="manager-decision-list__heading"><h2>Activities</h2><span>{visible.length} shown</span></div>
          <div className="manager-decision-filters"><label><Search size={17} aria-hidden="true" /><span className="sr-only">Search activities</span><input type="search" placeholder="Number, name or project" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label><span className="sr-only">Filter by project</span><select value={project} onChange={(event) => setProject(event.target.value)}><option value="">All projects</option>{projectNames.map((name) => <option key={name}>{name}</option>)}</select></label></div>
          {visible.length === 0 ? <p>No activities match your filters.</p> : <div className="manager-decision-rows">{visible.map((item) => <button className={`manager-decision-row${item.activityId === selected?.activityId ? ' is-selected' : ''}`} type="button" key={item.activityId} onClick={() => setParams({ activity: String(item.activityId) })} aria-current={item.activityId === selected?.activityId ? 'true' : undefined}><span><strong>{item.activityNumber} · {item.activityName}</strong><small>{item.projectName}</small><small>{item.translators.find((person) => person.responsible)?.translatorName ?? 'No responsible translator'}</small></span><ArrowRight size={17} aria-hidden="true" /></button>)}</div>}
        </section>
        {selected && <div className="manager-decision-main">
          <section className="profile-card manager-decision-identity"><div className="manager-decision-identity__top"><div><p className="manager-context">{selected.projectName} / {selected.activityNumber}</p><h2>{selected.activityName}</h2></div><span className="manager-status-chip">{activityStatusLabels[selected.status as keyof typeof activityStatusLabels] ?? selected.status.replaceAll('_', ' ')}</span></div>{selectedRisk ? <div className="manager-decision-alert"><strong>{selectedRisk.severity === 'HIGH' ? 'High priority' : 'Watch'}</strong><ul>{selectedRisk.signals.map((signal) => <li key={signal.code}>{signal.message}</li>)}</ul></div> : riskError ? <p className="manager-decision-note">Risk flags could not be loaded. Open Monitoring to retry.</p> : <p className="manager-decision-note">No current risk flag for this activity.</p>}<div className="manager-decision-facts"><div><span>Responsible translator</span><strong>{responsible?.translatorName ?? 'Not assigned'}</strong></div><div><span>Supporting translators</span><strong>{selected.translators.filter((person) => !person.responsible).map((person) => person.translatorName).join(', ') || 'None'}</strong></div><div><span>Assigned</span><strong>{responsible?.assignedDate ? formatDate(responsible.assignedDate) : 'Not assigned'}</strong></div><div><span>Planned dates</span><strong>{(() => { const activity = projects.flatMap((item) => item.activities).find((item) => item.id === selected.activityId); return activity?.startDate && activity?.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Not set' })()}</strong></div></div><div className="manager-decision-links"><Link to={`/project-manager/projects/${selected.projectId}/activities/${selected.activityId}`}>Manage activity and team</Link><Link to={`/project-manager/progress?activity=${selected.activityId}`}>Open progress detail</Link></div></section>
          <section className="profile-card manager-decision-progress"><div className="manager-decision-list__heading"><h2>Reported work and estimate</h2><small>{progress?.latestEstimate ? `Latest estimate: ${formatWeekRange(progress.latestEstimate.weekStartDate)}` : 'No weekly estimate'}</small></div>{progressError ? <p role="alert">{progressError}</p> : !progress ? <p role="status">Loading reported work…</p> : <><div className="manager-decision-metrics"><div><span>Worked</span><strong>{value(progress.workedHours, 'hours')}</strong><small>{progress.missingHoursRecordCount} records without hours</small></div><div><span>Translated</span><strong>{value(progress.translatedVolume, progress.activity.volumeUnitLabel ?? 'pages')}</strong><small>Reported volume</small></div><div><span>Remaining</span><strong>{value(progress.latestEstimate?.remainingVolume, progress.activity.volumeUnitLabel ?? 'pages')}</strong><small>Estimate snapshot</small></div><div><span>Estimated total</span><strong>{value(progress.latestEstimate?.estimatedTotalVolume, progress.activity.volumeUnitLabel ?? 'pages')}</strong><small>Latest snapshot</small></div><div><span>Rework</span><strong>{value(progress.reworkVolume, 'pages')}</strong><small>Separate from translation</small></div></div><p className="manager-decision-note">{progress.workRecordCount} daily records · Last record {progress.lastRecordDate ? formatDate(progress.lastRecordDate) : 'not reported'}. Reported volume is not verified unique coverage.</p></>}</section>
          <section className="profile-card manager-decision-candidates"><div className="manager-decision-list__heading"><div><h2>Replace responsible translator</h2><p>Eligible people have no open assignment in your projects, or already support this activity. This does not include schedules or time off.</p></div></div>{!responsible ? <p>No responsible translator to replace. Assign the initial team from activity details.</p> : candidates.length === 0 ? <p>No eligible replacement is available from current assignments.</p> : <><div className="manager-candidate-list" role="group" aria-label="Replacement candidates">{candidates.map((person) => <button type="button" key={person.id} className={`manager-candidate${person.id === candidateId ? ' is-selected' : ''}`} aria-pressed={person.id === candidateId} onClick={() => setCandidateId(person.id)}><strong>{person.name}</strong><span>{person.openActivities} open {person.openActivities === 1 ? 'activity' : 'activities'} in your projects{supportingIds.has(person.id) ? ' · supporting here' : ''}</span></button>)}</div>{candidate && <div className="manager-candidate-context"><h3>{candidate.name}’s other work</h3><p>{otherWork.length} other assigned {otherWork.length === 1 ? 'activity' : 'activities'} in your projects, including closed work</p>{otherWork.length ? <ul>{otherWork.map((item) => <li key={item.activityId}><strong>{item.activityNumber} · {item.activityName}</strong><span>{item.projectName} · {item.translators.find((person) => person.translatorId === candidate.id)?.responsible ? 'Responsible' : 'Supporting'}</span></li>)}</ul> : <p>No other assigned activity is shown in your projects.</p>}<button className="button button--primary" type="button" disabled={saving} onClick={() => void replace()}>{saving ? 'Replacing…' : `Replace with ${candidate.name}`}</button></div>}</>}</section>
        </div>}
      </div>}
    </div>
  </WorkspaceLayout>
}
