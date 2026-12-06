import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, CalendarDays, Clock, FileText, RefreshCw, RotateCcw, UsersRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { managerNavigation, useManagerProject, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { ActivityLabel, NoDataPanel, NotReportedRow, StatusBadge } from '../components/Presentation'
import { ProjectTeamDialog } from '../components/ProjectTeamDialog'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate, formatDateTimeInAlmaty, formatVolume, formatWeekRange, formatWorkHours, toNumberOrNull } from '../lib/activity-format'
import { ApiError, managerProgressApi, projectManagerApi, type ManagerActivity, type ProblemActivity } from '../lib/api'
import type { ManagerActivityProgress } from '../types/manager-progress'

function initials(name: string | null | undefined) {
  if (!name) return '—'
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
}

function activitySections(projectId: number, activityId: number) {
  const base = `/project-manager/projects/${projectId}/activities/${activityId}`
  return [
    { label: 'Progress', to: base, end: true },
    { label: 'Estimate history', to: `${base}/estimates` },
    { label: 'Assignment', to: `${base}/assignment` },
  ]
}

function progressError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session expired. Sign in again.'
    if (error.status === 403) return 'You do not have access to activity progress.'
    if (error.status === 404) return 'This activity is no longer available in your projects.'
  }
  return 'Activity progress could not be loaded. Check your connection and retry.'
}

export type ManagerActivitySection = 'progress' | 'estimates' | 'assignment'

export function ManagerActivityProgressPage({ section = 'progress' }: { section?: ManagerActivitySection }) {
  const { projectId, activityId } = useParams()
  const projectKey = Number(projectId)
  const activityKey = Number(activityId)
  const { projects } = useManagerProjects()
  const { project, reload: reloadProject } = useManagerProject(projectKey)
  const [progress, setProgress] = useState<ManagerActivityProgress | null>(null)
  const [activity, setActivity] = useState<ManagerActivity | null>(null)
  const [risk, setRisk] = useState<ProblemActivity | null>(null)
  const [teamDialogOpen, setTeamDialogOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [progressResult, activityResult, problemResult] = await Promise.all([
        managerProgressApi.progress(activityKey),
        projectManagerApi.activity(projectKey, activityKey),
        projectManagerApi.problemActivities().catch(() => null),
      ])
      setProgress(progressResult)
      setActivity(activityResult)
      setRisk(problemResult?.activities.find((item) => item.activityId === activityKey) ?? null)
    } catch (caught) {
      setProgress(null)
      setError(progressError(caught))
    } finally {
      setLoading(false)
    }
  }, [activityKey, projectKey])

  useEffect(() => { void load() }, [load])

  const sectionLabel = section === 'estimates' ? 'Estimate history' : section === 'assignment' ? 'Assignment' : 'Progress'
  const title = activity ? `${activity.name} — ${sectionLabel}` : 'Activity progress'
  const unit = progress?.activity.volumeUnitLabel ?? 'pages'
  const estimate = progress?.latestEstimate
  const estimateHistory = progress?.estimateHistory?.length
    ? progress.estimateHistory
    : estimate ? [estimate] : []
  const hasAnyReport = Boolean(progress && (progress.workRecordCount > 0 || estimate))
  const responsible = activity?.responsibleTranslatorName ?? risk?.responsibleTranslatorName ?? null

  return (
    <WorkspaceLayout navItems={managerNavigation(projects)} role="PROJECT_MANAGER" title="Activity monitoring">
      <PageTemplate
        actions={activity ? (
          <Link className="button button--secondary" to={`/project-manager/projects/${projectKey}/activities/${activityKey}/edit`}>
            Edit activity
          </Link>
        ) : undefined}
        backLabel={project?.name ?? 'Project activities'}
        backTo={`/project-manager/projects/${projectKey}`}
        breadcrumb={[
          { label: 'Projects', to: '/project-manager/projects' },
          { label: project?.name ?? 'Project', to: `/project-manager/projects/${projectKey}` },
          { label: activity?.number ?? 'Activity', to: `/project-manager/projects/${projectKey}/activities/${activityKey}` },
          { label: sectionLabel },
        ]}
        description={activity ? (
          <span className="page-description-line">
            <ActivityLabel name={activity.name} number={activity.number} project={project?.name} />
            <StatusBadge status={activity.status as never} />
            <span>{responsible ? `Responsible: ${responsible}` : 'No responsible translator'}</span>
          </span>
        ) : undefined}
        sectionNav={activity ? activitySections(projectKey, activityKey) : undefined}
        title={title}
      >
        {loading && <section aria-busy="true" className="feature-card" role="status">Loading activity progress…</section>}
        {!loading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={() => void load()} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}

        {!loading && progress && activity && (
          <>
            {section === 'progress' && (
              <div className="activity-section-stack">
                {!hasAnyReport ? (
                  <NoDataPanel
                    title="No work reported yet"
                    action={(
                      <Link className="button button--secondary" to={`/project-manager/staffing?activity=${activityKey}`}>
                        Review staffing
                      </Link>
                    )}
                  >
                    <p>
                      {responsible
                        ? `${responsible} (${initials(responsible)}) is responsible for ${activity.number}.`
                        : 'No responsible translator is assigned.'}
                    </p>
                    <p>
                      Expected next: a daily record or the first weekly remaining estimate.
                      {activity.dueDate ? ` Planned due date ${formatDate(activity.dueDate)}.` : ''}
                    </p>
                  </NoDataPanel>
                ) : (
                  <>
                    <div className="activity-progress-grid">
                      {toNumberOrNull(progress.workedHours) != null && (
                        <article className="activity-progress-card">
                          <span><Clock aria-hidden="true" size={13} /> Worked hours</span>
                          <strong>{formatWorkHours(progress.workedHours)}</strong>
                          <small>{progress.missingHoursRecordCount > 0
                            ? `Partial — ${progress.missingHoursRecordCount} of ${progress.workRecordCount} records have no hours`
                            : 'All recorded hours included'}</small>
                        </article>
                      )}
                      {toNumberOrNull(progress.translatedVolume) != null && (
                        <article className="activity-progress-card">
                          <span><FileText aria-hidden="true" size={13} /> Translated volume</span>
                          <strong>{formatVolume(progress.translatedVolume)} <small>{unit}</small></strong>
                          <small>Reported by all translators on this activity</small>
                        </article>
                      )}
                      {estimate && (
                        <article className="activity-progress-card">
                          <span><CalendarDays aria-hidden="true" size={13} /> Remaining volume</span>
                          <strong>{formatVolume(estimate.remainingVolume)} <small>{unit}</small></strong>
                          <small>Latest estimate · week of {formatWeekRange(estimate.weekStartDate)}</small>
                        </article>
                      )}
                      {estimate?.estimatedTotalVolume != null && (
                        <article className="activity-progress-card">
                          <span>Estimated total</span>
                          <strong>{formatVolume(estimate.estimatedTotalVolume)} <small>{unit}</small></strong>
                          <small>{estimate.historicalEstimateAvailable
                            ? 'Completed volume plus the remaining volume at that estimate'
                            : 'This legacy estimate has no completed-volume snapshot'}</small>
                        </article>
                      )}
                      {toNumberOrNull(progress.reworkVolume) != null && (
                        <article className="activity-progress-card">
                          <span><RotateCcw aria-hidden="true" size={13} /> Rework volume</span>
                          <strong>{formatVolume(progress.reworkVolume)} <small>{unit}</small></strong>
                          <small>Correction work, kept separate from translated volume</small>
                        </article>
                      )}
                      <article className="activity-progress-card">
                        <span><UsersRound aria-hidden="true" size={13} /> Reporting translators</span>
                        <strong>{progress.reportingTranslatorCount}</strong>
                        <small>{progress.workRecordCount} daily {progress.workRecordCount === 1 ? 'record' : 'records'}</small>
                      </article>
                    </div>

                    <NotReportedRow items={[
                      ...(toNumberOrNull(progress.workedHours) == null ? [{ label: 'Worked hours', reason: 'no hours entered' }] : []),
                      ...(toNumberOrNull(progress.translatedVolume) == null ? [{ label: 'Translated volume', reason: 'no volume reported' }] : []),
                      ...(!estimate ? [{ label: 'Remaining volume', reason: 'no weekly estimate yet' }] : []),
                      ...(estimate && estimate.estimatedTotalVolume == null ? [{ label: 'Estimated total', reason: 'legacy estimate without a snapshot' }] : []),
                    ]} />

                    {estimate && (
                      <p className="field-hint">
                        Estimate as of {formatDateTimeInAlmaty(estimate.updatedAt)} (Almaty), reported by {responsible ?? 'the responsible translator'}.
                        {' '}Reported volume is not verified unique text; no completion percentage is inferred.
                      </p>
                    )}
                  </>
                )}

                <section className="activity-section-card" aria-labelledby="risk-title">
                  <div className="section-heading-v2">
                    <div>
                      <h2 id="risk-title">Risk flags</h2>
                      <p>Flags use the weekly estimate points and reported progress. A missing estimate is a gap, never zero.</p>
                    </div>
                  </div>
                  {risk ? (
                    <>
                      <p><strong className={risk.severity === 'HIGH' ? 'monitoring-badge monitoring-badge--high' : 'monitoring-badge monitoring-badge--medium'}>{risk.severity === 'HIGH' ? 'High priority' : 'Watch'}</strong></p>
                      <ul className="monitoring-signals">
                        {risk.signals.map((signal) => <li key={signal.code}>{signal.message}</li>)}
                      </ul>
                    </>
                  ) : (
                    <p className="manager-empty">No current risk flag for this activity.</p>
                  )}
                </section>

                <p className="field-hint">
                  <button className="button button--ghost button--compact" onClick={() => void load()} type="button">
                    <RefreshCw size={15} aria-hidden="true" /> Refresh this activity
                  </button>
                </p>
              </div>
            )}

            {section === 'estimates' && (
              <div className="activity-section-stack">
                {estimateHistory.length === 0 ? (
                  <NoDataPanel title="No weekly estimate yet">
                    <p>Remaining volume is unknown, not zero. The first estimate will appear here with its week and update time.</p>
                  </NoDataPanel>
                ) : (
                  <section className="activity-section-card" aria-labelledby="estimate-history-title">
                    <div className="section-heading-v2">
                      <div>
                        <h2 id="estimate-history-title">Weekly estimate history</h2>
                        <p>Reported points only, newest first. Missing weeks are gaps, not zero.</p>
                      </div>
                    </div>
                    <div className="record-table-wrapper">
                      <table className="record-table monitoring-table">
                        <thead>
                          <tr><th>Week</th><th>Remaining</th><th>Estimated total</th><th>Updated</th></tr>
                        </thead>
                        <tbody>
                          {estimateHistory.map((point) => (
                            <tr key={`${point.weekStartDate}-${point.updatedAt}`}>
                              <td><strong>{formatWeekRange(point.weekStartDate)}</strong></td>
                              <td>{formatVolume(point.remainingVolume)} <small>{unit} remaining</small></td>
                              <td>{point.estimatedTotalVolume == null
                                ? <span className="monitoring-muted">Not reported</span>
                                : <>{formatVolume(point.estimatedTotalVolume)} <small>{unit}</small></>}</td>
                              <td>{formatDateTimeInAlmaty(point.updatedAt)}<small>{responsible ?? 'Responsible translator'}</small></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="field-hint">
                      {estimateHistory.length === 1
                        ? 'One recorded week is shown. Future weeks add new points without rewriting earlier ones.'
                        : `${estimateHistory.length} recorded weeks are shown, newest first.`}
                      {' '}The completed-volume snapshot is missing on legacy points, so their estimated total is not inferred.
                    </p>
                  </section>
                )}
              </div>
            )}

            {section === 'assignment' && (
              <div className="activity-section-stack">
                <section className="activity-section-card" aria-labelledby="assignment-title">
                  <div className="section-heading-v2">
                    <div>
                      <h2 id="assignment-title">Current assignment</h2>
                      <p>Reported work and assignment load, not calendar availability.</p>
                    </div>
                    <Link className="button button--primary" data-primary-action="true" to={`/project-manager/staffing?activity=${activityKey}`}>
                      Open in staffing <ArrowRight aria-hidden="true" size={16} />
                    </Link>
                  </div>
                  <div className="activity-progress-grid">
                    <article className="activity-progress-card">
                      <span>Responsible translator</span>
                      <strong>{responsible ?? 'Not assigned'}</strong>
                      <small>{responsible ? `Initials ${initials(responsible)}` : 'Assign before work starts'}</small>
                    </article>
                    <article className="activity-progress-card">
                      <span>Supporting translators</span>
                      <strong>{activity.assistantTranslators.length === 0 ? 'None' : activity.assistantTranslators.map((person) => person.name).join(', ')}</strong>
                      <small>Supporting translators can also record work</small>
                    </article>
                    <article className="activity-progress-card">
                      <span>Planned dates</span>
                      <strong><CalendarDays aria-hidden="true" size={15} /> {activity.startDate && activity.dueDate ? `${formatDate(activity.startDate)} – ${formatDate(activity.dueDate)}` : 'Not set'}</strong>
                      <small>Planning dates, not daily records</small>
                    </article>
                    <article className="activity-progress-card">
                      <span>Open work in your projects</span>
                      <strong>{progress ? `${progress.workRecordCount} records` : '—'}</strong>
                      <small>Assignment load is compared in Staffing; no calendar data exists</small>
                    </article>
                  </div>
                  <p className="field-hint">
                    Replacement keeps existing work records. The staffing desk shows the candidate’s other activities and assignment load before you confirm.
                  </p>
                </section>
                <button className="button button--secondary" onClick={() => setTeamDialogOpen(true)} type="button">
                  Open project editorial team
                </button>
              </div>
            )}
          </>
        )}
        {teamDialogOpen && project && (
          <ProjectTeamDialog
            activity={activity}
            onChanged={async () => { await Promise.all([load(), reloadProject()]) }}
            onClose={() => setTeamDialogOpen(false)}
            project={project}
          />
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
