import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatVolume } from '../lib/activity-format'
import { ApiError, projectManagerApi, type MonitoringSeverity, type TranslatorPerformanceResponse, type TranslatorPerformanceRow } from '../lib/api'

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

const loadPerformance = () => projectManagerApi.translatorPerformance()

function SeverityBadge({ severity }: { severity: MonitoringSeverity }) {
  return <span className={`monitoring-badge monitoring-badge--${severity.toLowerCase()}`}>{severity === 'HIGH' ? 'High priority' : 'Watch'}</span>
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="inline-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{message}</p>
    <button className="button button--secondary" type="button" onClick={onRetry}><RefreshCw size={16} aria-hidden="true" /> Retry</button></div>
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
      <h2 id="translator-performance-title">Correction and pace evidence</h2>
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

export function ProjectManagerPerformancePage() {
  const { projects } = useManagerProjects()
  return <WorkspaceLayout role="PROJECT_MANAGER" title="Translator performance" navItems={managerNavigation(projects)}>
    <PageTemplate
      backLabel="Command center"
      backTo="/project-manager"
      breadcrumb={[
        { label: 'Command center', to: '/project-manager' },
        { label: 'Translator performance' },
      ]}
      description="Correction rate and pace evidence for translators in your projects. Missing timed hours are shown as gaps, never as zero."
      title="Translator performance"
    >
      <TranslatorPerformanceSection />
    </PageTemplate>
  </WorkspaceLayout>
}
