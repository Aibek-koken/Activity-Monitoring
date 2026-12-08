import { useEffect, useState } from 'react'
import { AlertCircle, BarChart3, Clock, FileText, RefreshCw, RotateCcw, Search, CalendarDays } from 'lucide-react'
import type { ReactNode } from 'react'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { ApiError, managerProgressApi } from '../lib/api'
import { activityStatusLabels, formatDate, formatDateTimeInAlmaty, formatVolume, formatWeekRange, statusClassName, toNumberOrNull } from '../lib/activity-format'
import type { ManagerActivityProgress, ManagerActivitySummary } from '../types/manager-progress'
import type { ActivityStatus } from '../types/activity'

function progressError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session expired. Sign in again.'
    if (error.status === 403) return 'You do not have access to activity progress.'
    if (error.status === 404) return 'This activity is no longer available in your projects.'
  }
  return 'Activity progress could not be loaded. Check your connection and retry.'
}

function amount(value: number | string | null | undefined, unavailable = 'Unavailable') {
  const numeric = toNumberOrNull(value)
  return numeric === null ? unavailable : formatVolume(numeric)
}

function Metric({ label, value, unit, note, icon, unavailable }: { label: string; value?: number | string | null; unit: string; note: string; icon: ReactNode; unavailable?: string }) {
  const known = toNumberOrNull(value) !== null
  return <article className="manager-progress-metric" aria-label={label}>
    <div className="manager-progress-metric__label"><span>{label}</span>{icon}</div>
    <div className="manager-progress-metric__value"><strong>{amount(value, unavailable)}</strong>{known && <span>{unit}</span>}</div>
    <small>{note}</small>
  </article>
}

function ProgressDetail({ activityId }: { activityId: number }) {
  const [progress, setProgress] = useState<ManagerActivityProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let current = true
    void managerProgressApi.progress(activityId).then((result) => {
      if (current) { setProgress(result); setError('') }
    }).catch((caught: unknown) => {
      if (current) { setProgress(null); setError(progressError(caught)) }
    }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [activityId, revision])

  function reload() {
    setLoading(true)
    setError('')
    setRevision((value) => value + 1)
  }

  if (loading) return <section className="profile-card" role="status">Loading activity progress…</section>
  if (error) return <section className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" onClick={reload} type="button">Retry progress</button></section>
  if (!progress) return null

  const activity = progress.activity
  const estimate = progress.latestEstimate
  const volumeUnit = activity.volumeUnitLabel ?? 'pages'
  const actualVolumeNote = progress.workRecordCount === 0
    ? 'No daily work has been recorded yet.'
    : 'Reported volume across all translators; not a unique-text total.'
  const hoursNote = progress.workRecordCount === 0
    ? 'No daily records yet.'
    : progress.knownHoursRecordCount === 0
      ? 'No working hours were entered.'
      : progress.missingHoursRecordCount > 0
        ? 'Partial total — ' + progress.missingHoursRecordCount + ' of ' + progress.workRecordCount + ' records without hours.'
        : 'All recorded hours included.'

  return <section className="manager-progress-detail" aria-labelledby="progress-detail-heading">
    <div className="profile-card manager-progress-heading">
      <div><span className="manager-progress-eyebrow">{activity.activityNumber} · {activity.projectName}</span><h2 id="progress-detail-heading">{activity.activityName}</h2><span className={statusClassName(activity.status)}>{activityStatusLabels[activity.status]}</span></div>
      <button className="button button--secondary button--compact" onClick={reload} type="button"><RefreshCw size={16} aria-hidden="true" /> Refresh progress</button>
    </div>
    <section className="profile-card manager-progress-comparison" aria-labelledby="volume-comparison-heading">
      <div className="profile-card__heading"><div><h2 id="volume-comparison-heading">Activity volume comparison</h2><p>Recorded volume today compared with the latest full-work estimate.</p></div></div>
      <div className="manager-progress-comparison__values">
        <Metric label="Actually recorded to date" value={progress.translatedVolume} unit={`reported ${volumeUnit}`} note={actualVolumeNote} unavailable={progress.workRecordCount === 0 ? 'No records' : 'Unavailable'} icon={<FileText size={18} aria-hidden="true" />} />
        <Metric label="Estimated total work" value={estimate?.estimatedTotalVolume} unit={volumeUnit} note={estimate
          ? estimate.historicalEstimateAvailable
            ? `Snapshot plus remaining volume · ${formatWeekRange(estimate.weekStartDate)} · updated ${formatDateTimeInAlmaty(estimate.updatedAt)}`
            : `Unavailable: this older estimate has no completed-volume snapshot · ${formatWeekRange(estimate.weekStartDate)}`
          : 'Unavailable: no weekly estimate has been submitted.'} unavailable="Unavailable" icon={<BarChart3 size={18} aria-hidden="true" />} />
      </div>
      <div className="manager-progress-note"><AlertCircle size={18} aria-hidden="true" /><p>Reported volume may include overlapping pages or text recorded by different translators; it is not guaranteed to be unique.</p></div>
    </section>
    <div className="manager-progress-metrics">
      <Metric label="Worked hours" value={progress.workedHours} unit="hours" note={hoursNote} icon={<Clock size={18} aria-hidden="true" />} />
      <Metric label="Remaining volume" value={estimate?.remainingVolume} unit={`estimated ${volumeUnit}`} note={estimate ? `Latest estimate for ${formatWeekRange(estimate.weekStartDate)}; not a live remaining balance.` : 'Unavailable: no weekly estimate has been submitted.'} icon={<CalendarDays size={18} aria-hidden="true" />} />
      <Metric label="Rework volume" value={progress.reworkVolume} unit="pages" note="Reported correction work, separate from translated volume." icon={<RotateCcw size={18} aria-hidden="true" />} />
    </div>
    <section className="profile-card" aria-labelledby="reporting-heading">
      <div className="profile-card__heading"><div><h2 id="reporting-heading">Reporting details</h2><p>Source records and estimate freshness for this activity.</p></div></div>
      <dl className="manager-progress-facts">
        <div><dt>Reporting translators</dt><dd>{progress.reportingTranslatorCount}</dd></div>
        <div><dt>Daily records</dt><dd>{progress.workRecordCount}</dd></div>
        <div><dt>Records with hours</dt><dd>{progress.knownHoursRecordCount}</dd></div>
        <div><dt>Records without hours</dt><dd>{progress.missingHoursRecordCount}</dd></div>
        <div><dt>Last daily record</dt><dd>{formatDate(progress.lastRecordDate)}</dd></div>
        <div><dt>Activity created</dt><dd>{formatDate(activity.createdDate)}</dd></div>
        <div><dt>Latest estimate week</dt><dd>{estimate ? formatWeekRange(estimate.weekStartDate) : 'No estimate'}</dd></div>
        <div><dt>Estimate updated (Almaty)</dt><dd>{estimate ? formatDateTimeInAlmaty(estimate.updatedAt) : 'No estimate'}</dd></div>
      </dl>
      <div className="manager-progress-note"><AlertCircle size={18} aria-hidden="true" /><p>Rework is shown separately. No completion percentage or schedule forecast is inferred from these records.</p></div>
    </section>
  </section>
}

export function ProjectManagerProgressPage() {
  const { projects: managerProjects } = useManagerProjects()
  const [activities, setActivities] = useState<ManagerActivitySummary[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [project, setProject] = useState('')
  const [status, setStatus] = useState<ActivityStatus | ''>('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let current = true
    void managerProgressApi.activities().then((result) => {
      if (!current) return
      setActivities(result.activities)
      setProject((value) => result.activities.some((item) => String(item.projectId) === value) ? value : '')
      setError('')
    }).catch((caught: unknown) => { if (current) { setActivities([]); setError(progressError(caught)) } })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [revision])

  function refresh() {
    setLoading(true)
    setError('')
    setRevision((value) => value + 1)
  }

  const projects = Array.from(new Map(activities.map((item) => [item.projectId, item.projectName])))
  const query = search.trim().toLowerCase()
  const visible = activities.filter((item) => (!project || String(item.projectId) === project)
    && (!status || item.status === status)
    && (!query || [item.activityNumber, item.activityName, item.projectName].some((value) => value.toLowerCase().includes(query))))
  const selectedActivity = visible.find((item) => item.activityId === selected) ?? visible[0]

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Activity Progress" navItems={managerNavigation(managerProjects)}>
    <div className="workspace-content manager-progress-workspace">
      <section className="workspace-hero manager-progress-hero">
        <div><h1>Activity Progress</h1><p>Monitor recorded translation work and the latest remaining estimate across your projects.</p></div>
        <button className="button button--secondary" disabled={loading} onClick={refresh} type="button"><RefreshCw size={16} aria-hidden="true" /> Refresh activities</button>
      </section>
      {loading && <section className="feature-card" role="status">Loading activities…</section>}
      {error && <section className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error}</p><button className="button button--secondary" onClick={refresh} type="button">Retry activities</button></section>}
      {!loading && !error && (activities.length === 0 ? <div className="empty-state"><h2>No activities yet</h2><p>Activities in your projects will appear here.</p></div> : <>
        <section className="profile-card manager-progress-picker" aria-labelledby="activity-picker-heading">
          <div className="profile-card__heading"><div><h2 id="activity-picker-heading">Select an activity</h2><p>Filter the list to find the activity you want to inspect.</p></div></div>
          <div className="manager-progress-filters">
            <label>Project<select value={project} onChange={(event) => { setProject(event.target.value); setSelected(null) }}>
              <option value="">All projects</option>{projects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></label>
            <label>Status<select value={status} onChange={(event) => { setStatus(event.target.value as ActivityStatus | ''); setSelected(null) }}>
              <option value="">All statuses</option>{Object.entries(activityStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Search activities<span className="manager-progress-search"><Search size={17} aria-hidden="true" /><input type="search" placeholder="Number or name" value={search} onChange={(event) => { setSearch(event.target.value); setSelected(null) }} /></span></label>
          </div>
          <div className="manager-progress-results"><span role="status">{visible.length} of {activities.length} activities</span><button className="button button--ghost button--compact" onClick={() => { setProject(''); setStatus(''); setSearch(''); setSelected(null) }} type="button" disabled={!project && !status && !search}>Clear filters</button></div>
          {visible.length === 0 ? <p className="manager-empty">No activities match your filters.</p> :
            <label className="manager-progress-choice">Activity<select value={selectedActivity?.activityId ?? ''} onChange={(event) => setSelected(Number(event.target.value))}>
              {visible.map((item) => <option key={item.activityId} value={item.activityId}>{item.activityNumber} · {item.activityName} — {item.projectName}</option>)}
            </select></label>}
        </section>
        {selectedActivity && <ProgressDetail key={selectedActivity.activityId} activityId={selectedActivity.activityId} />}
      </>)}
    </div>
  </WorkspaceLayout>
}
