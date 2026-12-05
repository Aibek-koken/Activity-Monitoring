import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerMonitoringPage } from './ProjectManagerMonitoringPage'
import { projectManagerApi, type ProblemActivitiesResponse } from '../lib/api'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', () => ({
  ApiError: class ApiError extends Error { status: number; constructor(status: number) { super('error'); this.status = status } },
  projectManagerApi: { projects: vi.fn().mockResolvedValue({ projects: [] }), problemActivities: vi.fn() },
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

describe('ProjectManagerMonitoringPage', () => {
  beforeEach(() => {
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValue(problems)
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

  it('keeps the risk queue as the only page body and hides project/performance sections', async () => {
    render(<MemoryRouter><ProjectManagerMonitoringPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Problematic activities' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Projects' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Translator performance' })).not.toBeInTheDocument()
  })

  it('shows a retryable error', async () => {
    vi.mocked(projectManagerApi.problemActivities).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerMonitoringPage /></MemoryRouter>)
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load problematic activities')
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValueOnce(problems)
    screen.getByRole('button', { name: /Retry/ }).click()
    await waitFor(() => expect(screen.getByText('1 of 4 open activities need attention.')).toBeInTheDocument())
  })
})
