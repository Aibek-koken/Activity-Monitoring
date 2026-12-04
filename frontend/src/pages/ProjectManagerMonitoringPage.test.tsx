import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerMonitoringPage } from './ProjectManagerMonitoringPage'
import { projectManagerApi, type ProblemActivitiesResponse, type TranslatorPerformanceResponse } from '../lib/api'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', () => ({
  ApiError: class ApiError extends Error { status: number; constructor(status: number) { super('error'); this.status = status } },
  projectManagerApi: { projects: vi.fn().mockResolvedValue({ projects: [] }), problemActivities: vi.fn(), translatorPerformance: vi.fn() },
}))

const problems: ProblemActivitiesResponse = {
  asOf: '2026-12-02', monitoredActivities: 4,
  rules: { noWorkDays: 7, lowProgressMinDays: 14, lowProgressPercent: 15, risingEstimatePercent: 5, risingEstimateMinimum: 1 },
  activities: [{
    activityId: 1, projectId: 2, activityNumber: 'EL-2026-040', activityName: 'Banking strings', projectName: 'Mobile App',
    status: 'IN_PROGRESS', volumeUnit: 'WORDS', volumeUnitLabel: 'words', responsibleTranslatorName: 'Maya Chen',
    daysSinceAssigned: 30, completedVolume: 2, estimatedTotalVolume: 100, previousEstimatedTotalVolume: 80, progressPercent: 2,
    severity: 'HIGH',
    signals: [
      { code: 'RISING_ESTIMATE', severity: 'MEDIUM', message: 'Estimated total work rose from 80 to 100 words.' },
      { code: 'LOW_PROGRESS', severity: 'HIGH', message: 'Only 2% of the estimated total is complete.' },
    ],
  }],
}

const performance: TranslatorPerformanceResponse = {
  asOf: '2026-12-02',
  rules: { minimumTimedHours: 8, slowPacePercentOfMedian: 60, minimumDecisionsForRate: 2, correctionRatePercent: 50, redoPercent: 20 },
  translators: [
    {
      translatorId: 7, translatorName: 'Sloppy Sue', initials: 'SS', currentlyAssigned: true, volumeUnit: 'PAGES', volumeUnitLabel: 'pages',
      translatedVolume: 10, timedHours: 1, pacePerHour: null, teamMedianPace: null, decidedReviews: 2, correctionRequests: 2,
      correctionRatePercent: 100, flaggedMarks: 3, pagesToRedo: 7, redoPercent: 70, severity: 'HIGH',
      flags: [{ code: 'MANY_MISTAKES', severity: 'HIGH', message: 'Checks required corrections in 2 of 2 decided reviews.' }],
    },
    {
      translatorId: 8, translatorName: 'Steady Sam', initials: 'SS', currentlyAssigned: true, volumeUnit: 'PAGES', volumeUnitLabel: 'pages',
      translatedVolume: 50, timedHours: 10, pacePerHour: 5, teamMedianPace: 4, decidedReviews: 0, correctionRequests: 0,
      correctionRatePercent: null, flaggedMarks: 0, pagesToRedo: 0, redoPercent: null, severity: null, flags: [],
    },
  ],
}

describe('ProjectManagerMonitoringPage', () => {
  beforeEach(() => {
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValue(problems)
    vi.mocked(projectManagerApi.translatorPerformance).mockResolvedValue(performance)
  })
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('lists flagged activities with their reasons and unit-aware amounts', async () => {
    render(<MemoryRouter><ProjectManagerMonitoringPage /></MemoryRouter>)
    expect(await screen.findByText('Estimated total work rose from 80 to 100 words.')).toBeInTheDocument()
    expect(screen.getByText('Only 2% of the estimated total is complete.')).toBeInTheDocument()
    expect(screen.getByText('1 of 4 open activities need attention.')).toBeInTheDocument()
    expect(screen.getByText('100 words')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Problematic activities' })).getByText('High priority')).toBeInTheDocument()
  })

  it('shows flagged translators and explains missing data instead of guessing', async () => {
    render(<MemoryRouter><ProjectManagerMonitoringPage /></MemoryRouter>)
    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row')
    expect(within(rows[1]).getByText('Sloppy Sue')).toBeInTheDocument()
    expect(within(rows[1]).getByText(/Checks required corrections in 2 of 2/)).toBeInTheDocument()
    expect(within(rows[1]).getByText(/Needs 8\+ timed hours/)).toBeInTheDocument()
    expect(within(rows[2]).getByText('No concerns')).toBeInTheDocument()
  })

  it('shows a retryable error without hiding the other section', async () => {
    vi.mocked(projectManagerApi.problemActivities).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerMonitoringPage /></MemoryRouter>)
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load problematic activities')
    expect(await screen.findByText('Sloppy Sue')).toBeInTheDocument()
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValueOnce(problems)
    screen.getByRole('button', { name: /Retry/ }).click()
    await waitFor(() => expect(screen.getByText('1 of 4 open activities need attention.')).toBeInTheDocument())
  })
})
