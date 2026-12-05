import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { PageTemplate } from '../components/PageTemplate'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { formatDate, formatVolume } from '../lib/activity-format'
import {
  ApiError,
  projectManagerApi,
  type MonitoringSeverity,
  type ProblemActivitiesResponse,
  type ProblemActivity,
  type TranslatorPerformanceResponse,
  type TranslatorPerformanceRow,
} from '../lib/api'

type LoadState<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T }

function loadError(error: unknown, subject: string): string {
  if (error instanceof ApiError && error.status === 401) return `Your session has expired. Sign in again to view ${subject}.`
  if (error instanceof ApiError && error.status === 403) return 'Your account does not have access to the project-manager workspace.'
  return `We could not load ${subject}. Check your connection and try again.`
}

function useLoader<T>(load: () => Promise<T>, subject: string) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const run = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      setState({ status: 'ready', data: await load() })
    } catch (caught) {
      setState({ status: 'error', message: loadError(caught, subject) })
    }
  }, [load, subject])
  useEffect(() => { void run() }, [run])
  return { state, reload: run }
}

const loadProblems = () => projectManagerApi.problemActivities()
const loadPerformance = () => projectManagerApi.translatorPerformance()

function SeverityBadge({ severity }: { severity: MonitoringSeverity }) {
  return <span className={`monitoring-badge monitoring-badge--${severity.toLowerCase()}`}>{severity === 'HIGH' ? 'High priority' : 'Watch'}</span>
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{message}</p>
    <button className="button button--secondary" type="button" onClick={onRetry}><RefreshCw size={16} aria-hidden="true" /> Retry</button></div>
}

function amount(value: number | null, unit: string) {
  return value == null ? 'Unavailable' : `${formatVolume(value)} ${unit}`
}

function ProblemActivityCard({ activity }: { activity: ProblemActivity }) {
  return <article className={`monitoring-card monitoring-card--${activity.severity.toLowerCase()}`}>
    <header>
      <div><strong>{activity.activityNumber} · {activity.activityName}</strong><small>{activity.projectName}</small></div>
      <SeverityBadge severity={activity.severity} />
    </header>
    <ul className="monitoring-signals">{activity.signals.map((signal) => <li key={signal.code}>{signal.message}</li>)}</ul>
    <dl className="monitoring-facts">
      <div><dt>Responsible</dt><dd>{activity.responsibleTranslatorName ?? 'Nobody assigned'}</dd></div>
      <div><dt>Days since assigned</dt><dd>{activity.daysSinceAssigned}</dd></div>
      <div><dt>Recorded so far</dt><dd>{amount(activity.completedVolume, activity.volumeUnitLabel)}</dd></div>
      <div><dt>Estimated total</dt><dd>{amount(activity.estimatedTotalVolume, activity.volumeUnitLabel)}</dd></div>
      <div><dt>Progress</dt><dd>{activity.progressPercent == null ? 'Unavailable' : `${formatVolume(activity.progressPercent)}%`}</dd></div>
    </dl>
    <div className="monitoring-card__actions"><Link to={`/project-manager/projects/${activity.projectId}/activities/${activity.activityId}`}>Open activity</Link><Link to={`/project-manager/progress?activity=${activity.activityId}`}>View evidence</Link><Link to={`/project-manager/staffing?activity=${activity.activityId}`}>Staff this activity</Link></div>
  </article>
}

function ProblemActivitiesSection() {
  const { state, reload } = useLoader<ProblemActivitiesResponse>(loadProblems, 'problematic activities')
  return <section className="profile-card monitoring-section" aria-labelledby="problem-activities-title">
    <div className="profile-card__heading"><div>
      <h2 id="problem-activities-title">Problematic activities</h2>
      <p>{state.status === 'ready' ? `Checked ${formatDate(state.data.asOf)}.` : 'Checking open activity signals.'}</p>
    </div></div>
    {state.status === 'loading' && <p role="status" aria-busy="true">Checking activities…</p>}
    {state.status === 'error' && <SectionError message={state.message} onRetry={() => void reload()} />}
    {state.status === 'ready' && (state.data.activities.length === 0
      ? <p className="manager-empty" role="status">No flagged activities among {state.data.monitoredActivities} open {state.data.monitoredActivities === 1 ? 'activity' : 'activities'}.</p>
      : <>
        <p className="monitoring-summary" role="status">{state.data.activities.length} of {state.data.monitoredActivities} open {state.data.monitoredActivities === 1 ? 'activity needs' : 'activities need'} attention.</p>
        <div className="monitoring-list">{[...state.data.activities].sort((a, b) => Number(b.severity === 'HIGH') - Number(a.severity === 'HIGH')).map((activity) => <ProblemActivityCard key={activity.activityId} activity={activity} />)}</div>
        <details className="monitoring-rules"><summary>How flags are determined</summary><p>Flags use weekly estimate changes, work recorded after assignment, and progress against the estimated total. They follow the rules returned by the monitoring service. Missing estimates do not create a percentage.</p></details>
      </>)}
  </section>
}

function paceCell(row: TranslatorPerformanceRow, minimumHours: number) {
  if (row.pacePerHour == null) return <span className="monitoring-muted">Needs {minimumHours}+ timed hours ({formatVolume(row.timedHours)} so far)</span>
  return <>{formatVolume(row.pacePerHour)} {row.volumeUnitLabel}/h{row.teamMedianPace != null && <small>Team median {formatVolume(row.teamMedianPace)}</small>}</>
}

function mistakesCell(row: TranslatorPerformanceRow) {
  if (row.decidedReviews === 0) return <span className="monitoring-muted">No decided reviews yet</span>
  return <>{row.correctionRequests} of {row.decidedReviews} reviews needed corrections
    <small>{row.pagesToRedo} pages to redo{row.redoPercent != null ? ` · ${formatVolume(row.redoPercent)}% of reviewed work` : ''} · {row.flaggedMarks} marks</small></>
}

function TranslatorPerformanceSection() {
  const { state, reload } = useLoader<TranslatorPerformanceResponse>(loadPerformance, 'translator performance')
  return <section className="profile-card monitoring-section" aria-labelledby="translator-performance-title">
    <div className="profile-card__heading"><div>
      <h2 id="translator-performance-title">Translator performance</h2>
      {state.status === 'ready'
        ? <p>A translator is flagged for mistakes when at least {state.data.rules.correctionRatePercent}% of their decided reviews (minimum {state.data.rules.minimumDecisionsForRate}) required corrections,
          or when sent-back pages reach {state.data.rules.redoPercent}% of reviewed pages. Pace is flagged when it falls below {state.data.rules.slowPacePercentOfMedian}% of the team median, using only records with hours
          and at least {state.data.rules.minimumTimedHours} timed hours. Volumes in different units are never compared. Review results count toward the activity's current responsible translator.</p>
        : <p>Translators with frequent corrections or a slow working pace.</p>}
    </div></div>
    {state.status === 'loading' && <p role="status" aria-busy="true">Calculating performance…</p>}
    {state.status === 'error' && <SectionError message={state.message} onRetry={() => void reload()} />}
    {state.status === 'ready' && (state.data.translators.length === 0
      ? <p className="manager-empty">No translators are assigned to your projects yet.</p>
      : <div className="record-table-wrapper"><table className="record-table monitoring-table"><thead><tr><th>Translator</th><th>Pace</th><th>Mistakes</th><th>Assessment</th></tr></thead><tbody>
        {state.data.translators.map((row) => <tr key={`${row.translatorId}-${row.volumeUnit}`} className={row.severity ? `monitoring-row--${row.severity.toLowerCase()}` : undefined}>
          <td><strong>{row.translatorName}</strong><small>{row.volumeUnitLabel}{row.currentlyAssigned ? '' : ' · no longer assigned'}</small></td>
          <td>{paceCell(row, state.data.rules.minimumTimedHours)}</td>
          <td>{mistakesCell(row)}</td>
          <td>{row.flags.length === 0
            ? <span className="monitoring-muted">No concerns</span>
            : <ul className="monitoring-signals">{row.flags.map((flag) => <li key={flag.code}><SeverityBadge severity={flag.severity} /> {flag.message}</li>)}</ul>}</td>
        </tr>)}
      </tbody></table></div>)}
  </section>
}

export function ProjectManagerMonitoringPage() {
  const { projects } = useManagerProjects()
  return <WorkspaceLayout role="PROJECT_MANAGER" title="Manager command center" navItems={managerNavigation(projects)}>
    <PageTemplate
      description="Flagged activities first, with the evidence that triggered each signal. Then your projects and the people doing the work."
      title="Manager command center"
    >
      <ProblemActivitiesSection />
      <section className="activity-section-card" aria-labelledby="manager-projects-title">
        <div className="section-heading-v2">
          <div>
            <h2 id="manager-projects-title">Projects</h2>
            <p>Open a project to see its activities, editorial team and creation page.</p>
          </div>
          <Link className="button button--secondary button--compact" to="/project-manager/projects">All projects</Link>
        </div>
        {projects.length === 0 ? (
          <p className="manager-empty">No projects yet. Create one from Projects.</p>
        ) : (
          <div className="project-sections-grid">
            {projects.slice(0, 6).map((project) => (
              <Link className="project-section-card" key={project.id} to={`/project-manager/projects/${project.id}`}>
                <strong>{project.name}</strong>
                <span>{project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'} · {project.status.replaceAll('_', ' ').toLowerCase()}</span>
                <span>{project.responsibleChiefEditorName ? `Chief Editor: ${project.responsibleChiefEditorName}` : 'No responsible Chief Editor'}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <TranslatorPerformanceSection />
    </PageTemplate>
  </WorkspaceLayout>
}
