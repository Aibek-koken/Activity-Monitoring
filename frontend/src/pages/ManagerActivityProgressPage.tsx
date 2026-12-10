import { useCallback, useState } from 'react'
import { AlertCircle, ArrowRight, CalendarDays, Clock, FileText, RefreshCw } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { managerNavigation, useManagerProject } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { ActivityLabel, NoDataPanel, NotReportedRow, StatusBadge } from '../components/Presentation'
import { ProjectTeamDialog } from '../components/ProjectTeamDialog'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatDate, formatDateTimeInAlmaty, formatVolume, formatWeekRange, toNumberOrNull } from '../lib/activity-format'
import { ApiError, managerProgressApi, projectManagerApi } from '../lib/api'
import { useProgressRequest } from './useProgressRequest'

function initials(name: string | null | undefined) {
  if (!name) return '—'
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
}

function activitySections(projectId: number, activityId: number, explicitProgress: boolean) {
  const base = `/project-manager/projects/${projectId}/activities/${activityId}`
  return [
    { label: 'Progress', to: explicitProgress ? `${base}/progress` : base, end: true },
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
  return <ActivityDetails key={`${projectId}/${activityId}`} projectKey={Number(projectId)} activityKey={Number(activityId)} section={section} />
}

function ActivityDetails({ projectKey, activityKey, section }: {
  projectKey: number; activityKey: number; section: ManagerActivitySection
}) {
  const { pathname } = useLocation()
  const { project, reload: reloadProject, error: projectError } = useManagerProject(projectKey)
  const [teamDialogOpen, setTeamDialogOpen] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = () => setRevision((value) => value + 1)
  const readProgress = useCallback(async () => {
    const result = await managerProgressApi.progress(activityKey)
    if (result.activity.projectId !== projectKey || result.activity.activityId !== activityKey) {
      throw new ApiError(404, 'Activity not found')
    }
    return result
  }, [activityKey, projectKey])
  const readActivity = useCallback(() => projectManagerApi.activity(projectKey, activityKey), [activityKey, projectKey])
  const report = useProgressRequest(readProgress, revision)
  const details = useProgressRequest(readActivity, revision)
  const flags = useProgressRequest(projectManagerApi.problemActivities, revision)
  const accessDenied = details.status === 'error' && details.error instanceof ApiError
    && [401, 403, 404].includes(details.error.status)
  const error = accessDenied ? progressError(details.error) : report.status === 'error' ? progressError(report.error) : ''
  const progress = !error && report.status === 'ready' ? report.data : null
  const activity = details.status === 'ready' ? details.data : null
  const risk = flags.status === 'ready' ? flags.data.activities.find((item) => item.activityId === activityKey) : null
  const info = progress?.activity
  const sectionLabel = section === 'estimates' ? 'Estimate history' : section === 'assignment' ? 'Assignment' : 'Progress'
  const title = info ? `${info.activityName} — ${sectionLabel}` : 'Activity progress'
  const unit = progress?.activity.volumeUnitLabel ?? 'pages'
  const estimate = progress?.latestEstimate
  const estimateHistory = progress?.estimateHistory?.length
    ? progress.estimateHistory
    : estimate ? [estimate] : []
  const hasAnyReport = Boolean(progress && (progress.workRecordCount > 0 || estimate))
  const responsible = activity?.responsibleTranslatorName

  return (
    <WorkspaceLayout navItems={managerNavigation()} role="PROJECT_MANAGER" title="Activity monitoring">
      <PageTemplate
        actions={info && section !== 'assignment' ? (
          <Link className="button button--secondary" to={`/project-manager/projects/${projectKey}/activities/${activityKey}/edit`}>
            Edit activity
          </Link>
        ) : undefined}
        backLabel={info?.projectName ?? 'Project activities'}
        backTo={`/project-manager/projects/${projectKey}`}
        breadcrumb={[
          { label: 'Projects', to: '/project-manager/projects' },
          { label: info?.projectName ?? 'Project', to: `/project-manager/projects/${projectKey}` },
          { label: info?.activityNumber ?? 'Activity', to: `/project-manager/projects/${projectKey}/activities/${activityKey}` },
          { label: sectionLabel },
        ]}
        description={info ? (
          <span className="page-description-line">
            <ActivityLabel name={info.activityName} number={info.activityNumber} project={info.projectName} />
            <StatusBadge status={info.status} />
            {activity && <span>{responsible ? `Responsible: ${responsible}` : 'No responsible translator'}</span>}
          </span>
        ) : undefined}
        sectionNav={info ? activitySections(projectKey, activityKey, pathname.endsWith('/progress')) : undefined}
        title={title}
      >
        {!error && report.status === 'loading' && <section aria-busy="true" className="feature-card" role="status">{revision ? 'Refreshing activity progress…' : 'Loading activity progress…'}</section>}
        {error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={refresh} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}

        {progress && (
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
                    {activity && <p>
                      {responsible
                        ? `${responsible} (${initials(responsible)}) is responsible for ${activity.number}.`
                        : 'No responsible translator is assigned.'}
                    </p>}
                    <p>
                      Expected next: a daily record or the first weekly remaining estimate.
                      {activity?.dueDate ? ` Planned due date ${formatDate(activity.dueDate)}.` : ''}
                    </p>
                  </NoDataPanel>
                ) : (
                  <>
                    <div className="activity-progress-grid">
                      {toNumberOrNull(progress.workedHours) != null && (
                        <article className="activity-progress-card">
                          <span><Clock aria-hidden="true" size={13} /> Worked hours</span>
                          <strong>{formatVolume(progress.workedHours)} <small>h</small></strong>
                          <small>{progress.missingHoursRecordCount > 0
                            ? `Partial — ${progress.missingHoursRecordCount} of ${progress.workRecordCount} records have no hours`
                            : 'All recorded hours included'}</small>
                        </article>
                      )}
                      {toNumberOrNull(progress.translatedVolume) != null && (
                        <article className="activity-progress-card">
                          <span><FileText aria-hidden="true" size={13} /> Translated volume</span>
                          <strong>{formatVolume(progress.translatedVolume)} <small>{unit}</small></strong>
                          <small>First-time translation from daily records</small>
                        </article>
                      )}
                      {estimate && (
                        <article className="activity-progress-card">
                          <span><CalendarDays aria-hidden="true" size={13} /> Remaining volume</span>
                          <strong>{formatVolume(estimate.remainingVolume)} <small>{unit}</small></strong>
                          <small>Week of {formatWeekRange(estimate.weekStartDate)}<br />Updated {formatDateTimeInAlmaty(estimate.updatedAt)} (Almaty)</small>
                        </article>
                      )}
                    </div>

                    <NotReportedRow items={[
                      ...(toNumberOrNull(progress.workedHours) == null ? [{ label: 'Worked hours', reason: 'no hours entered' }] : []),
                      ...(toNumberOrNull(progress.translatedVolume) == null ? [{ label: 'Translated volume', reason: 'no volume reported' }] : []),
                      ...(!estimate ? [{ label: 'Remaining volume', reason: 'no weekly estimate yet' }] : []),
                      ...(estimate && estimate.estimatedTotalVolume == null ? [{ label: 'Estimated total', reason: 'legacy estimate without a snapshot' }] : []),
                    ]} />

                    <dl className="progress-report-facts" aria-label="Reporting details">
                      {estimate?.estimatedTotalVolume != null && <div><dt>Estimated total</dt><dd>{formatVolume(estimate.estimatedTotalVolume)} {unit}</dd></div>}
                      {progress.reworkVolume != null && <div><dt>Rework</dt><dd>{formatVolume(progress.reworkVolume)} pages</dd></div>}
                      <div><dt>Reporting translators</dt><dd>{progress.reportingTranslatorCount}</dd></div>
                      <div><dt>Daily records</dt><dd>{progress.workRecordCount}</dd></div>
                      {progress.lastRecordDate && <div><dt>Last daily record</dt><dd>{formatDate(progress.lastRecordDate)}</dd></div>}
                    </dl>
                  </>
                )}

                <section className="activity-section-card" aria-labelledby="risk-title">
                  <div className="section-heading-v2">
                    <div>
                      <h2 id="risk-title">Risk flags</h2>
                      <p>Flags use the weekly estimate points and reported progress. A missing estimate is a gap, never zero.</p>
                    </div>
                  </div>
                  {flags.status === 'loading' ? <p role="status">Loading risk flags…</p>
                    : flags.status === 'error' ? <p role="status">Risk flags could not be loaded.</p>
                    : risk ? (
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
                  <button className="button button--ghost button--compact" onClick={refresh} type="button">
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
                              <td>{formatDateTimeInAlmaty(point.updatedAt)} (Almaty)</td>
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

            {details.status === 'error' && <div role="alert" className="inline-error">
              <p>Activity assignment details could not be loaded.</p>
              <button type="button" className="button button--secondary" onClick={refresh}>Retry details</button>
            </div>}
            {section === 'assignment' && details.status === 'loading' && <p role="status">Loading assignment…</p>}
            {section === 'assignment' && activity && (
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
                {projectError && <p role="alert">{projectError} <button type="button" className="button button--secondary" onClick={reloadProject}>Retry project</button></p>}
                <button disabled={!project} className="button button--secondary" onClick={() => setTeamDialogOpen(true)} type="button">
                  Open project editorial team
                </button>
              </div>
            )}
          </>
        )}
        {!error && teamDialogOpen && project && (
          <ProjectTeamDialog
            activity={activity}
            onChanged={async () => { refresh(); await reloadProject() }}
            onClose={() => setTeamDialogOpen(false)}
            project={project}
          />
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
