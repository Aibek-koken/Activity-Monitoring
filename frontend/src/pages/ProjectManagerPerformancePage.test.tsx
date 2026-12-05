import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerPerformancePage } from './ProjectManagerPerformancePage'
import { projectManagerApi, type TranslatorPerformanceResponse } from '../lib/api'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', () => ({
  ApiError: class ApiError extends Error { status: number; constructor(status: number) { super('error'); this.status = status } },
  projectManagerApi: { projects: vi.fn().mockResolvedValue({ projects: [] }), translatorPerformance: vi.fn() },
}))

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

describe('ProjectManagerPerformancePage', () => {
  beforeEach(() => {
    vi.mocked(projectManagerApi.translatorPerformance).mockResolvedValue(performance)
  })
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('shows flagged translators and explains missing data instead of guessing', async () => {
    render(<MemoryRouter><ProjectManagerPerformancePage /></MemoryRouter>)
    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row')
    expect(within(rows[1]).getByText('Sloppy Sue')).toBeInTheDocument()
    expect(within(rows[1]).getByText(/Checks required corrections in 2 of 2/)).toBeInTheDocument()
    expect(within(rows[1]).getByText(/Needs 8\+ timed hours/)).toBeInTheDocument()
    expect(within(rows[2]).getByText('No concerns')).toBeInTheDocument()
  })

  it('does not load the risk queue on the performance route', async () => {
    render(<MemoryRouter><ProjectManagerPerformancePage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { level: 1, name: 'Translator performance' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Problematic activities' })).not.toBeInTheDocument()
  })

  it('retries a failed performance load', async () => {
    vi.mocked(projectManagerApi.translatorPerformance).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerPerformancePage /></MemoryRouter>)
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load translator performance')
    screen.getByRole('button', { name: /Retry/ }).click()
    await waitFor(() => expect(screen.getByText('Sloppy Sue')).toBeInTheDocument())
  })
})
