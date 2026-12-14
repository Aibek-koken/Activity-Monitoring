import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Highlighter, RefreshCw } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { chiefEditorNavigation } from '../components/ChiefEditorNavigation'
import { FilterBar, FilterField, FilterSearch } from '../components/FilterBar'
import { PageTemplate } from '../components/PageTemplate'
import { ActivityLabel, SummaryStrip } from '../components/Presentation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { formatCheckingTime, formatDate, formatDateTimeInAlmaty, toNumberOrNull } from '../lib/activity-format'
import { chiefEditorApi } from '../lib/api'
import type { AssignedProject, ReviewQueue, ReviewQueueItem, ReviewWorkload } from '../types/review'
import { reviewIsUrgent } from '../lib/review-attention'

function versionLabel(kind: ReviewQueueItem['kind']) {
  return kind === 'WEEKLY' ? 'Weekly' : 'Final'
}

export function ChiefEditorDashboardPage() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const decisionNotice = (location.state as { decisionNotice?: string } | null)?.decisionNotice
  const projectId = Number(params.get('project') ?? 0) || null
  const kindFilter = params.get('kind') ?? ''
  const reviewSearch = params.get('q') ?? ''
  const [projects, setProjects] = useState<AssignedProject[]>([])
  const [queue, setQueue] = useState<ReviewQueue | null>(null)
  const [nextReview, setNextReview] = useState<ReviewQueueItem | null>(null)
  const [workload, setWorkload] = useState<ReviewWorkload | null>(null)
  const [searchDraft, setSearchDraft] = useState(reviewSearch)
  const [page, setPage] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attentionNow, setAttentionNow] = useState(Date.now())
  const requestSequence = useRef(0)
  const previousSearch = useRef(reviewSearch)

  const loadDashboard = useCallback(async (requestedPage = 0) => {
    const requestId = ++requestSequence.current
    setIsLoading(true)
    setError(null)
    try {
      const [projectResult, queueResult, nextResult, workloadResult] = await Promise.all([
        chiefEditorApi.projects(),
        chiefEditorApi.reviews(requestedPage, 20, projectId, kindFilter, reviewSearch),
        chiefEditorApi.reviews(0, 1),
        chiefEditorApi.workload(),
      ])
      if (requestId !== requestSequence.current) return
      setProjects(projectResult.projects)
      setQueue(queueResult)
      setNextReview(nextResult.reviews[0] ?? null)
      setWorkload(workloadResult)
      setPage(queueResult.page)
    } catch {
      if (requestId === requestSequence.current) setError('The review queue could not be loaded. Check the API connection and try again.')
    } finally {
      if (requestId === requestSequence.current) setIsLoading(false)
    }
  }, [kindFilter, projectId, reviewSearch])

  useEffect(() => { void loadDashboard(0) }, [loadDashboard])
  useEffect(() => {
    const refresh = () => { if (!document.hidden) { setAttentionNow(Date.now()); void loadDashboard(page) } }
    const timer = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [loadDashboard, page])

  useEffect(() => {
    setSearchDraft((current) => current === previousSearch.current ? reviewSearch : current)
    previousSearch.current = reviewSearch
  }, [reviewSearch])

  useEffect(() => {
    if (searchDraft === reviewSearch) return
    const timer = window.setTimeout(() => {
      setParams((current) => {
        const next = new URLSearchParams(current)
        if (searchDraft) next.set('q', searchDraft)
        else next.delete('q')
        return next
      }, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchDraft, reviewSearch, setParams])

  const setFilter = (key: string, value: string) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  }

  const knownHours = toNumberOrNull(workload?.knownExpectedHours)
  const availableHours = toNumberOrNull(workload?.availableWeeklyHours)
  const remainingHours = toNumberOrNull(workload?.remainingHours)
  const overBy = availableHours != null && knownHours != null ? knownHours - availableHours : null
  const queueExceeds = Boolean(workload?.queueExceedsWeek) || (overBy != null && overBy > 0)
  const unscored = workload?.missingEstimateCount ?? 0
  const summaryTone = availableHours == null ? 'neutral' : queueExceeds ? 'warning' : 'success'
  const headline = availableHours == null
    ? 'Weekly availability is not set'
    : queueExceeds
      ? `Over your ${formatCheckingTime(availableHours)} week by ${formatCheckingTime(overBy ?? Math.abs(remainingHours ?? 0))}`
      : workload?.completeForecast
        ? `Fits within your ${formatCheckingTime(availableHours)} week`
        : `Known hours fit within your ${formatCheckingTime(availableHours)} week`

  return (
    <WorkspaceLayout navItems={chiefEditorNavigation(projects, workload)} role="CHIEF_EDITOR" title="Review queue">
      <PageTemplate
        actions={nextReview ? (
          <Link className="button button--primary" data-primary-action="true" to={`/chief-editor/reviews/${nextReview.id}`}>
            Open next version <ArrowRight aria-hidden="true" size={17} />
          </Link>
        ) : undefined}
        backLabel="Projects"
        backTo="/chief-editor"
        breadcrumb={projectId
          ? [
              { label: 'Projects', to: '/chief-editor' },
              { label: projects.find((project) => project.id === projectId)?.projectName ?? 'Project' },
              { label: 'Review queue' },
            ]
          : [
              { label: 'Projects', to: '/chief-editor' },
              { label: 'Review queue' },
            ]}
        description="Open versions across all your projects, newest first. Known checking hours stay separate from versions without an estimate."
        title="Review queue"
      >
        {decisionNotice && <p className="form-success" role="status">{decisionNotice}</p>}
        <SummaryStrip
          headline={headline}
          link={{ label: 'Workload', to: '/chief-editor/workload' }}
          metrics={[
            { label: 'Open versions', value: workload?.openCount ?? '—' },
            { label: 'Known queue hours', value: knownHours == null || (knownHours === 0 && unscored > 0) ? '—' : formatCheckingTime(knownHours) },
            {
              label: 'Hours left',
              value: availableHours == null
                ? '—'
                : remainingHours == null
                  ? '—'
                  : remainingHours < 0
                    ? `${formatCheckingTime(Math.abs(remainingHours))} over`
                    : `${formatCheckingTime(remainingHours)} left`,
            },
          ]}
          note={unscored > 0 ? `Unscored: ${unscored} ${unscored === 1 ? 'version has' : 'versions have'} no checking-time estimate.` : undefined}
          tone={summaryTone}
        />

        <FilterBar label="Filter the review queue">
          <FilterField className="filter-field--search" htmlFor="review-search" label="Search">
            <FilterSearch
              id="review-search"
              onChange={setSearchDraft}
              placeholder="Activity number or name"
              value={searchDraft}
            />
          </FilterField>
          <FilterField htmlFor="review-project" label="Project">
            <select id="review-project" onChange={(event) => setFilter('project', event.target.value)} value={projectId ?? ''}>
              <option value="">All projects</option>
              {[...projects].sort((a, b) => a.projectName.localeCompare(b.projectName)).map((project) => (
                <option key={project.id} value={project.id}>{project.projectName}</option>
              ))}
            </select>
          </FilterField>
          <FilterField htmlFor="review-kind" label="Version">
            <select id="review-kind" onChange={(event) => setFilter('kind', event.target.value)} value={kindFilter}>
              <option value="">All open</option>
              <option value="WEEKLY">Weekly</option>
              <option value="FINAL">Final</option>
            </select>
          </FilterField>
        </FilterBar>

        {isLoading && (
          <section aria-busy="true" aria-label="Loading review queue" className="review-loading">
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--body" />
            <span className="skeleton skeleton--body" />
          </section>
        )}

        {!isLoading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <div>
              <h2>Review queue unavailable</h2>
              <p>{error}</p>
            </div>
            <button className="button button--secondary" type="button" onClick={() => void loadDashboard(page)}>
              <RefreshCw size={17} aria-hidden="true" /> Retry
            </button>
          </section>
        )}

        {!isLoading && !error && queue && (
          <section aria-labelledby="review-queue-title" className="editor-queue-section">
            <div className="section-heading-v2">
              <div>
                <h2 id="review-queue-title">Open versions</h2>
                <p>Newest submissions first.</p>
              </div>
            </div>

            {queue.reviews.length === 0 ? (
              <div className="empty-state empty-state--compact">
                <h3>No versions waiting</h3>
                <p>{projectId || kindFilter || reviewSearch ? 'No open versions match these filters. Clear a filter to see more.' : 'New assigned submissions will appear here.'}</p>
                {(projectId || kindFilter || reviewSearch) && (
                  <button className="button button--secondary" onClick={() => setParams(new URLSearchParams())} type="button">Clear filters</button>
                )}
              </div>
            ) : (
              <div>
                {[...queue.reviews].sort((a, b) => Number(Boolean(b.newReview)) - Number(Boolean(a.newReview))
                  || Number(reviewIsUrgent(b, attentionNow)) - Number(reviewIsUrgent(a, attentionNow))
                  || b.submittedAt.localeCompare(a.submittedAt)).map((review) => (
                  <Link className="editor-queue-row" key={review.id} to={`/chief-editor/reviews/${review.id}`}>
                    <span className="editor-queue-row__identity">
                      {reviewIsUrgent(review, attentionNow)
                        ? <span className="attention-badge attention-badge--urgent">Review time running out</span>
                        : review.newReview && <span className="attention-badge attention-badge--new">New</span>}
                      <ActivityLabel name={review.activityName} number={review.activityNumber} project={review.projectName} />
                      <small>
                        {versionLabel(review.kind)} version · Cycle {review.cycleNumber}
                        {review.weekStartDate ? ` · week of ${formatDate(review.weekStartDate)}` : ''}
                      </small>
                    </span>
                    <span className="editor-queue-row__meta">
                      <strong>{review.expectedCheckingHours == null ? 'Estimate needed' : `${formatCheckingTime(review.expectedCheckingHours)} expected`}</strong>
                      <small>
                        <CalendarDays aria-hidden="true" size={12} /> Submitted {formatDateTimeInAlmaty(review.submittedAt)}
                        {review.annotationCount > 0 ? <> · <Highlighter aria-hidden="true" size={12} /> {review.annotationCount}</> : null}
                      </small>
                    </span>
                    <ChevronRight aria-hidden="true" size={18} />
                  </Link>
                ))}
              </div>
            )}

            {queue.totalPages > 1 && (
              <nav aria-label="Review queue pages" className="review-pagination">
                <button
                  aria-label="Previous review page"
                  className="button button--secondary button--compact"
                  disabled={page === 0}
                  onClick={() => void loadDashboard(page - 1)}
                  type="button"
                >
                  <ChevronLeft size={16} aria-hidden="true" /> Previous
                </button>
                <span>Page {page + 1} of {queue.totalPages}</span>
                <button
                  aria-label="Next review page"
                  className="button button--secondary button--compact"
                  disabled={page + 1 >= queue.totalPages}
                  onClick={() => void loadDashboard(page + 1)}
                  type="button"
                >
                  Next <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            )}
          </section>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
