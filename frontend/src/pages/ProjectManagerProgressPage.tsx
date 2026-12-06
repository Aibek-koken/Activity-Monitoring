import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, RefreshCw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { FilterBar, FilterField, FilterSearch } from '../components/FilterBar'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { ActivityLabel, NoDataPanel, StatusBadge, SummaryStrip } from '../components/Presentation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { activityStatusLabels, formatDate, formatVolume } from '../lib/activity-format'
import { ApiError, managerProgressApi, projectManagerApi, type ProblemActivity, type ProblemActivitiesResponse } from '../lib/api'
import type { ManagerActivitySummary } from '../types/manager-progress'
import type { ActivityStatus } from '../types/activity'

function loadError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session expired. Sign in again.'
    if (error.status === 403) return 'You do not have access to activity monitoring.'
  }
  return 'Activities could not be loaded. Check your connection and retry.'
}

export function ProjectManagerProgressPage() {
  const { projects } = useManagerProjects()
  const [params, setParams] = useSearchParams()
  const [activities, setActivities] = useState<ManagerActivitySummary[]>([])
  const [problems, setProblems] = useState<ProblemActivitiesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const query = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const projectFilter = params.get('project') ?? ''

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [activityResult, problemResult] = await Promise.all([
        managerProgressApi.activities(),
        projectManagerApi.problemActivities().catch(() => null),
      ])
      setActivities(activityResult.activities)
      setProblems(problemResult)
    } catch (caught) {
      setActivities([])
      setError(loadError(caught))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const setFilter = (key: string, value: string) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  }

  const riskByActivity = new Map<number, ProblemActivity>((problems?.activities ?? []).map((item) => [item.activityId, item]))
  const projectOptions = Array.from(new Map(activities.map((item) => [item.projectId, item.projectName])))
  const normalizedQuery = query.trim().toLowerCase()
  const visible = activities
    .filter((item) => (
      (!projectFilter || String(item.projectId) === projectFilter)
      && (!status || item.status === status)
      && (!normalizedQuery || `${item.activityNumber} ${item.activityName} ${item.projectName}`.toLowerCase().includes(normalizedQuery))
    ))
    .sort((a, b) => {
      const aRisk = riskByActivity.get(a.activityId)
      const bRisk = riskByActivity.get(b.activityId)
      const severity = Number(bRisk?.severity === 'HIGH') - Number(aRisk?.severity === 'HIGH')
      if (severity !== 0) return severity
      if (Boolean(bRisk) !== Boolean(aRisk)) return Number(Boolean(bRisk)) - Number(Boolean(aRisk))
      return a.activityNumber.localeCompare(b.activityNumber)
    })
  const flagged = visible.filter((item) => riskByActivity.has(item.activityId))
  const high = flagged.filter((item) => riskByActivity.get(item.activityId)?.severity === 'HIGH')

  return (
    <WorkspaceLayout navItems={managerNavigation(projects)} role="PROJECT_MANAGER" title="Activity monitoring">
      <PageTemplate
        actions={(
          <button className="button button--secondary" disabled={loading} onClick={() => void load()} type="button">
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </button>
        )}
        breadcrumb={[
          { label: 'Command center', to: '/project-manager' },
          { label: 'Activity monitoring' },
        ]}
        description="One activity list sorted by risk, then by activity number. Open an activity for progress, estimate history and assignment."
        title="Activity monitoring"
      >
        {!loading && !error && activities.length > 0 && (
          <SummaryStrip
            headline={high.length > 0
              ? `${high.length} ${high.length === 1 ? 'activity is' : 'activities are'} high priority`
              : flagged.length > 0
                ? `${flagged.length} ${flagged.length === 1 ? 'activity needs' : 'activities need'} attention`
                : 'No flagged activities'}
            metrics={[
              { label: 'Monitored', value: activities.length },
              { label: 'Flagged', value: flagged.length },
              { label: 'High priority', value: high.length },
            ]}
            note={problems ? `Checked ${formatDate(problems.asOf)} · ${problems.monitoredActivities} open activities monitored.` : undefined}
            tone={high.length > 0 ? 'warning' : 'neutral'}
          />
        )}

        <FilterBar label="Filter activities">
          <FilterField className="filter-field--search" htmlFor="monitor-search" label="Search">
            <FilterSearch
              id="monitor-search"
              onChange={(value) => setFilter('q', value)}
              placeholder="Number, name or project"
              value={query}
            />
          </FilterField>
          <FilterField htmlFor="monitor-project" label="Project">
            <select id="monitor-project" onChange={(event) => setFilter('project', event.target.value)} value={projectFilter}>
              <option value="">All projects</option>
              {projectOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </FilterField>
          <FilterField htmlFor="monitor-status" label="Status">
            <select id="monitor-status" onChange={(event) => setFilter('status', event.target.value)} value={status}>
              <option value="">All statuses</option>
              {(Object.entries(activityStatusLabels) as [ActivityStatus, string][]).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </FilterField>
        </FilterBar>

        {loading && <section aria-busy="true" className="feature-card" role="status">Loading activities…</section>}
        {!loading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={() => void load()} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}
        {!loading && !error && activities.length === 0 && (
          <NoDataPanel title="No activities yet" action={<Link className="button button--primary" to="/project-manager/projects">Open projects</Link>}>
            <p>Activities in your projects will appear here.</p>
          </NoDataPanel>
        )}
        {!loading && !error && activities.length > 0 && visible.length === 0 && (
          <NoDataPanel title="No activities match these filters">
            <p>Try another project, status or search term.</p>
          </NoDataPanel>
        )}

        {!loading && !error && visible.length > 0 && (
          <section aria-labelledby="monitored-activities-title" className="activity-section-card">
            <div className="section-heading-v2">
              <div>
                <h2 id="monitored-activities-title">Activities</h2>
                <p>{visible.length} shown · risk first</p>
              </div>
            </div>
            <div className="monitoring-activity-list">
              {visible.map((activity) => {
                const risk = riskByActivity.get(activity.activityId)
                return (
                  <Link className="monitoring-activity-row" key={activity.activityId} to={`/project-manager/projects/${activity.projectId}/activities/${activity.activityId}`}>
                    <span>
                      <ActivityLabel name={activity.activityName} number={activity.activityNumber} project={activity.projectName} />
                      {risk ? (
                        <small>
                          <span className={`monitoring-badge monitoring-badge--${risk.severity.toLowerCase()}`}>{risk.severity === 'HIGH' ? 'High priority' : 'Watch'}</span>
                          {' '}{risk.signals[0]?.message}
                          {risk.signals.length > 1 ? ` · ${risk.signals.length - 1} more signal${risk.signals.length === 2 ? '' : 's'}` : ''}
                        </small>
                      ) : (
                        <small>No risk flag</small>
                      )}
                    </span>
                    <span className="monitoring-activity-row__facts">
                      <span><small>Created</small><strong>{formatDate(activity.createdDate)}</strong></span>
                      <span><small>Unit</small><strong>{activity.volumeUnitLabel ?? 'pages'}</strong></span>
                      <span><small>Estimated total</small><strong>{risk?.estimatedTotalVolume != null ? `${formatVolume(risk.estimatedTotalVolume)} ${risk.volumeUnitLabel}` : 'Not reported'}</strong></span>
                    </span>
                    <span className="monitoring-activity-row__meta">
                      <StatusBadge status={activity.status} />
                      <small>{risk ? `${risk.signals.length} risk ${risk.signals.length === 1 ? 'signal' : 'signals'}` : 'No current risk signal'}</small>
                    </span>
                    <ArrowRight aria-hidden="true" size={18} />
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {problems && (
          <details className="monitoring-rules">
            <summary>How flags are determined</summary>
            <p>Flags use the weekly estimate points and reported progress returned by the monitoring service. Missing estimates are gaps, not zero.</p>
          </details>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
