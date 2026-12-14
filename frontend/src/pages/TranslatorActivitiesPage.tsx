import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRight, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { ActivityLabel, StatusBadge } from '../components/Presentation'
import { PageTemplate } from '../components/PageTemplate'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { activityStatusLabels, formatDate, formatPages, toNumberOrNull } from '../lib/activity-format'
import { updateFilter } from '../lib/work-presentation'
import { todayLocalDateString } from '../lib/date'
import { translatorActivityApi } from '../lib/api'
import type { ActivityStatus, ActivitySummary } from '../types/activity'

function dateParam(value: string | null): string {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    ? value
    : ''
}

function nextAction(activity: ActivitySummary): string {
  if (activity.weeklyVersionUnderChecking) return 'Weekly version under checking'
  if (activity.status === 'CORRECTION_REQUIRED') return 'Review corrections'
  if (activity.status === 'FINISHED') return activity.responsible ? 'Submit final version' : 'View finished work'
  if (activity.status === 'UNDER_CHECKING' || activity.status === 'CORRECTED') return 'View checking status'
  if (activity.status === 'COMPLETED') return 'View completed work'
  if (activity.progress?.lastRecordDate === todayLocalDateString()) return 'Continue work'
  return 'Record daily work'
}

function nextActionSection(activity: ActivitySummary): string {
  if (activity.status === 'CORRECTION_REQUIRED' || activity.status === 'FINISHED' || activity.status === 'COMPLETED') return 'versions'
  if (activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS') {
    return activity.progress?.lastRecordDate === todayLocalDateString() ? 'overview' : 'daily'
  }
  return 'overview'
}

function activityPath(activity: ActivitySummary, search: string): string {
  const suffix = search ? `?${search}` : ''
  return `/translator/activities/${activity.id}/${nextActionSection(activity)}${suffix}`
}

export function TranslatorActivitiesPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [activities, setActivities] = useState<ActivitySummary[]>([])
  const query = searchParams.get('q') ?? ''
  const assignmentParam = searchParams.get('assignment')
  const assignment = assignmentParam === 'responsible' || assignmentParam === 'assisting'
    ? assignmentParam
    : 'all'
  const statusParam = searchParams.get('status')
  const status = Object.keys(activityStatusLabels).includes(statusParam ?? '')
    ? statusParam as ActivityStatus
    : null
  const assignedFrom = dateParam(searchParams.get('from'))
  const assignedTo = dateParam(searchParams.get('to'))
  const hasAdvancedFilters = Boolean(status || assignedFrom || assignedTo)
  const listSearch = new URLSearchParams()
  if (query.trim()) listSearch.set('q', query.trim())
  if (assignment !== 'all') listSearch.set('assignment', assignment)
  if (status) listSearch.set('status', status)
  if (assignedFrom) listSearch.set('from', assignedFrom)
  if (assignedTo) listSearch.set('to', assignedTo)
  const detailSearch = listSearch.toString()
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [draftStatus, setDraftStatus] = useState<ActivityStatus | ''>('')
  const [draftFrom, setDraftFrom] = useState('')
  const [draftTo, setDraftTo] = useState('')
  const filterToolbarRef = useRef<HTMLDivElement>(null)
  const filterButtonRef = useRef<HTMLButtonElement>(null)
  const { flash } = useMutationFeedback()
  const isDraftRangeInvalid = Boolean(draftFrom && draftTo && draftFrom > draftTo)

  const loadActivities = useCallback(async (search: string) => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await translatorActivityApi.list(search)
      setActivities(response.activities)
    } catch {
      setError('Assigned activities could not be loaded. Check the API connection and try again.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadActivities(query)
    }, 220)
    return () => window.clearTimeout(handle)
  }, [loadActivities, query])
  useEffect(() => {
    const refresh = () => { if (!document.hidden) void loadActivities(query) }
    const timer = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [loadActivities, query])

  useEffect(() => {
    if (isLoading) return
    const state = location.state as { highlightActivityId?: number; highlightBadge?: string; highlightTone?: 'saved' | 'complete' } | null
    if (!state?.highlightActivityId) return
    const elementId = `translator-activity-${state.highlightActivityId}`
    if (!document.getElementById(elementId)) return
    const handle = window.setTimeout(() => {
      flash(elementId, state.highlightBadge ?? 'Saved', state.highlightTone ?? 'saved')
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    }, 0)
    return () => window.clearTimeout(handle)
  }, [activities, flash, isLoading, location.pathname, location.search, location.state, navigate])

  const today = todayLocalDateString()
  const visibleActivities = useMemo(() => activities
    .filter((activity) => (
      (assignment === 'all' || activity.responsible === (assignment === 'responsible'))
      && (!status || activity.status === status)
      && (!assignedFrom || activity.assignedDate >= assignedFrom)
      && (!assignedTo || activity.assignedDate <= assignedTo)
    ))
    .sort((a, b) => {
      if (a.newAssignment !== b.newAssignment) return Number(Boolean(b.newAssignment)) - Number(Boolean(a.newAssignment))
      if (a.newAssignment && b.newAssignment) return (b.attentionAt ?? '').localeCompare(a.attentionAt ?? '')
      const rank = (activity: ActivitySummary) => {
        if ((activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS')
          && activity.progress?.lastRecordDate !== today) return 0
        if (activity.status === 'CORRECTION_REQUIRED') return 1
        if (activity.status === 'FINISHED') return 2
        return 3
      }
      return rank(a) - rank(b) || b.id - a.id
    }),
  [activities, assignment, status, assignedFrom, assignedTo, today])

  useEffect(() => {
    if (isLoading || error || location.hash !== '#daily-entry') return
    const next = activities.find((item) => (
      (item.status === 'ASSIGNED' || item.status === 'IN_PROGRESS')
      && item.progress?.lastRecordDate !== todayLocalDateString()
    )) ?? activities.find((item) => item.status === 'ASSIGNED' || item.status === 'IN_PROGRESS')
    if (next) navigate(`/translator/activities/${next.id}/daily${location.search}`, { replace: true })
  }, [activities, error, isLoading, location.hash, location.search, navigate])

  const needsRecordToday = activities.filter((activity) => (
    (activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS')
    && activity.progress?.lastRecordDate !== today
  ))
  const correctionsWaiting = activities.filter((activity) => activity.status === 'CORRECTION_REQUIRED')
  const nextActivity = needsRecordToday[0]
    ?? correctionsWaiting[0]
    ?? activities.find((activity) => activity.status === 'FINISHED')
    ?? visibleActivities[0]

  const setFilter = (key: string, value: string | null) => {
    setSearchParams((current) => new URLSearchParams(updateFilter(current.toString(), key, value)), { replace: key === 'q' })
  }

  const setAssignment = (value: 'all' | 'responsible' | 'assisting') => {
    setFilter('assignment', value === 'all' ? null : value)
  }

  const toggleAdvancedFilters = () => {
    if (!isFilterOpen) {
      setDraftStatus(status ?? '')
      setDraftFrom(assignedFrom)
      setDraftTo(assignedTo)
    }
    setIsFilterOpen((open) => !open)
  }

  const applyAdvancedFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDraftRangeInvalid) return
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      for (const key of ['status', 'from', 'to']) next.delete(key)
      if (draftStatus) next.set('status', draftStatus)
      if (draftFrom) next.set('from', draftFrom)
      if (draftTo) next.set('to', draftTo)
      return next
    })
    setIsFilterOpen(false)
    filterButtonRef.current?.focus()
  }

  const clearAdvancedFilters = () => {
    setDraftStatus('')
    setDraftFrom('')
    setDraftTo('')
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      for (const key of ['status', 'from', 'to']) next.delete(key)
      return next
    })
    setIsFilterOpen(false)
    filterButtonRef.current?.focus()
  }

  useEffect(() => {
    if (!isFilterOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!filterToolbarRef.current?.contains(event.target as Node)) setIsFilterOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFilterOpen(false)
        filterButtonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isFilterOpen])

  const clearFilters = () => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      for (const key of ['q', 'assignment', 'status', 'from', 'to']) next.delete(key)
      return next
    })
  }

  return (
    <WorkspaceLayout role="TRANSLATOR" title="Assigned activities">
      <PageTemplate
        actions={nextActivity ? (
          <Link className="button button--primary" data-primary-action="true" to={activityPath(nextActivity, detailSearch)}>
            {needsRecordToday.length > 0 ? 'Record today’s work' : nextAction(nextActivity)}
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        ) : undefined}
        description="Your assigned texts, the next action for each, and the work due today."
        title="Assigned activities"
      >
        <section aria-label="Today at a glance" className="summary-strip" data-testid="translator-today">
          <div className="summary-strip__headline">
            <p data-testid="translator-today-answer">
              {needsRecordToday.length > 0
                ? `${needsRecordToday.length} ${needsRecordToday.length === 1 ? 'activity needs' : 'activities need'} a record today`
                : 'No daily record is waiting today'}
            </p>
            <small>
              {correctionsWaiting.length > 0
                ? `${correctionsWaiting.length} correction ${correctionsWaiting.length === 1 ? 'request is' : 'requests are'} waiting`
                : 'No correction requests are waiting'}
            </small>
          </div>
          <dl className="summary-strip__metrics">
            <div>
              <dt>Due today</dt>
              <dd data-testid="translator-today-due">{needsRecordToday.length}</dd>
            </div>
            <div>
              <dt>Corrections</dt>
              <dd data-testid="translator-today-corrections">{correctionsWaiting.length}</dd>
            </div>
            <div>
              <dt>Next action</dt>
              <dd data-testid="translator-today-next">{nextActivity ? nextAction(nextActivity) : 'Nothing waiting'}</dd>
            </div>
          </dl>
        </section>

        <section aria-label="Filter assigned activities" className="filter-bar" ref={filterToolbarRef}>
          <div className="filter-bar__grid">
            <label className="filter-field filter-field--search" htmlFor="activity-search">
              <span>Search</span>
              <span className="filter-search">
                <Search aria-hidden="true" size={17} />
                <input
                  id="activity-search"
                  onChange={(event) => setFilter('q', event.target.value || null)}
                  placeholder="Activity number or name"
                  type="search"
                  value={query}
                />
              </span>
            </label>
            <label className="filter-field" htmlFor="activity-status-quick">
              <span>Status</span>
              <select id="activity-status-quick" onChange={(event) => setFilter('status', event.target.value || null)} value={status ?? ''}>
                <option value="">Current work</option>
                {(Object.entries(activityStatusLabels) as [ActivityStatus, string][]).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <div className="filter-field">
              <span id="assignment-label">My role</span>
              <div aria-label="Filter by assignment" className="assignment-filter" role="group">
                {([
                  ['all', 'All'],
                  ['responsible', 'Responsible'],
                  ['assisting', 'Assisting'],
                ] as const).map(([value, label]) => (
                  <button
                    aria-pressed={assignment === value}
                    className="assignment-filter__option"
                    key={value}
                    onClick={() => setAssignment(value)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-field filter-field--action">
              <span>Filters</span>
              <button
                aria-controls="activity-more-filters"
                aria-expanded={isFilterOpen}
                aria-label={hasAdvancedFilters ? 'More filters (active)' : 'More filters'}
                className={`button activity-filter-button${hasAdvancedFilters ? ' activity-filter-button--active' : ''}`}
                onClick={toggleAdvancedFilters}
                ref={filterButtonRef}
                title="More filters"
                type="button"
              >
                <SlidersHorizontal aria-hidden="true" size={18} />
                <span>{hasAdvancedFilters ? 'Filters active' : 'More filters'}</span>
              </button>
            </div>
            <div className="filter-field filter-field--action">
              <span>Reset</span>
              <button className="button button--secondary" disabled={!query && !hasAdvancedFilters && assignment === 'all'} onClick={clearFilters} type="button">
                Clear filters
              </button>
            </div>
          </div>
          <form className="activity-filter-popover" hidden={!isFilterOpen} id="activity-more-filters" onSubmit={applyAdvancedFilters}>
            <strong>More filters</strong>
            <div className="field-group">
              <label htmlFor="activity-status-filter">Status</label>
              <select id="activity-status-filter" onChange={(event) => setDraftStatus(event.target.value as ActivityStatus | '')} value={draftStatus}>
                <option value="">All statuses</option>
                {(Object.entries(activityStatusLabels) as [ActivityStatus, string][]).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="activity-filter-popover__dates">
              <div className="field-group">
                <label htmlFor="activity-assigned-from">Assigned from</label>
                <input aria-invalid={isDraftRangeInvalid} id="activity-assigned-from" onChange={(event) => setDraftFrom(event.target.value)} type="date" value={draftFrom} />
              </div>
              <div className="field-group">
                <label htmlFor="activity-assigned-to">Assigned to</label>
                <input aria-invalid={isDraftRangeInvalid} id="activity-assigned-to" onChange={(event) => setDraftTo(event.target.value)} type="date" value={draftTo} />
              </div>
            </div>
            {isDraftRangeInvalid && <p className="field-error" role="alert">Start date must be on or before end date.</p>}
            <div className="activity-filter-popover__actions">
              <button className="button button--ghost button--compact" onClick={clearAdvancedFilters} type="button">Clear</button>
              <button className="button button--primary button--compact" disabled={isDraftRangeInvalid} type="submit">Apply filters</button>
            </div>
          </form>
        </section>

        {isLoading && (
          <section className="activity-list activity-list--loading" aria-busy="true" aria-label="Loading activities">
            {[0, 1, 2].map((item) => (
              <div className="activity-row activity-row--skeleton" key={item}>
                <span className="skeleton skeleton--title" />
                <span className="skeleton skeleton--body" />
                <span className="skeleton skeleton--badge" />
              </div>
            ))}
          </section>
        )}

        {!isLoading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <div>
              <h2>Activities unavailable</h2>
              <p>{error}</p>
            </div>
            <button className="button button--secondary" type="button" onClick={() => void loadActivities(query)}>
              <RefreshCw size={17} aria-hidden="true" />
              Retry
            </button>
          </section>
        )}

        {!isLoading && !error && visibleActivities.length === 0 && (
          <section className="empty-state">
            <h2>{query.trim() || hasAdvancedFilters ? 'No matching activities' : assignment !== 'all' ? 'No activities in this role' : 'No assigned activities'}</h2>
            <p>{query.trim()
              ? 'Try a different activity number or name.'
              : hasAdvancedFilters ? 'Try a different status or assigned-date range.'
              : assignment !== 'all' ? 'Choose another assignment filter to see your activities.' : 'Assigned translation work will appear here.'}</p>
            {(query || hasAdvancedFilters || assignment !== 'all') && (
              <button className="button button--secondary" onClick={clearFilters} type="button">Clear filters</button>
            )}
          </section>
        )}

        {!isLoading && !error && visibleActivities.length > 0 && (
          <section className="activity-list" aria-label="Assigned activities" id="activity-list">
            <div className="activity-list__heading">
              <h2>{visibleActivities.length} {visibleActivities.length === 1 ? 'activity' : 'activities'}</h2>
              <span>Open a text to continue</span>
            </div>
            {visibleActivities.map((activity) => {
              const recordCount = activity.progress?.recordCount ?? 0
              const hasRecords = recordCount > 0
              const total = toNumberOrNull(activity.progress?.totalTranslatedVolume)
              return (
                <Link className="activity-row" id={`translator-activity-${activity.id}`} key={activity.id} to={`/translator/activities/${activity.id}${detailSearch ? `?${detailSearch}` : ''}`}>
                  <span className="activity-row__main">
                    <ActivityLabel name={activity.activityName} number={activity.activityNumber} project={activity.projectName} />
                    <small>{activity.responsible ? 'Responsible' : 'Assisting'}</small>
                  </span>
                  <span className="activity-row__meta">
                    {activity.newAssignment && <span className="attention-badge attention-badge--new">New</span>}
                    <StatusBadge status={activity.status} />
                    {activity.weeklyVersionUnderChecking && <span className="attention-badge attention-badge--checking">Version sent</span>}
                  </span>
                  <span className="activity-row__progress">
                    <strong>{hasRecords ? formatPages(total) : total == null ? 'Not reported' : '—'}</strong>
                    <span>{hasRecords ? `Logged by you · ${formatDate(activity.progress?.lastRecordDate)}` : 'No records yet'}</span>
                  </span>
                  <span className="activity-row__action">{nextAction(activity)} <span aria-hidden="true">↗</span></span>
                </Link>
              )
            })}
          </section>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
