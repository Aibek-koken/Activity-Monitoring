import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { PageTemplate } from '../components/PageTemplate'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { formatDate, formatVolume } from '../lib/activity-format'
import { ApiError, projectManagerApi, type MonitoringSeverity, type ProblemActivitiesResponse, type ProblemActivity } from '../lib/api'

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

function SeverityBadge({ severity }: { severity: MonitoringSeverity }) {
  return <span className={`monitoring-badge monitoring-badge--${severity.toLowerCase()}`}>{severity === 'HIGH' ? 'High priority' : 'Watch'}</span>
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{message}</p>
    <button className="button button--secondary" type="button" onClick={onRetry}><RefreshCw size={16} aria-hidden="true" /> Retry</button></div>
}

function amount(value: number | null, unit: string) {
  return value == null ? 'Not reported' : `${formatVolume(value)} ${unit}`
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
      <div><dt>Progress</dt><dd>{activity.progressPercent == null ? 'Not reported' : `${formatVolume(activity.progressPercent)}%`}</dd></div>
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

export function ProjectManagerMonitoringPage() {
  const { projects } = useManagerProjects()
  return <WorkspaceLayout role="PROJECT_MANAGER" title="Manager command center" navItems={managerNavigation(projects)}>
    <PageTemplate
      description="One risk queue, sorted high priority first. Each card carries the evidence and the direct actions for that activity."
      title="Manager command center"
    >
      <ProblemActivitiesSection />
    </PageTemplate>
  </WorkspaceLayout>
}
