import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerProgressPage } from './ProjectManagerProgressPage'
import { ApiError, managerProgressApi, projectManagerApi } from '../lib/api'
import type { ManagerActivitySummary } from '../types/manager-progress'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../components/ManagerNavigation', () => ({
  managerNavigation: () => [],
  useManagerProjects: () => ({ projects: [], loading: false, error: '', reload: vi.fn() }),
}))
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  managerProgressApi: { activities: vi.fn(), progress: vi.fn() },
  projectManagerApi: { problemActivities: vi.fn() },
}))

const first: ManagerActivitySummary = {
  activityId: 10,
  activityNumber: 'EL-001',
  activityName: 'Legal translation',
  projectId: 1,
  projectName: 'Legal Portal',
  status: 'IN_PROGRESS',
  createdDate: '2026-11-01',
  volumeUnitLabel: 'pages',
}
const second: ManagerActivitySummary = {
  ...first,
  activityId: 20,
  activityNumber: 'EL-002',
  activityName: 'Terminology appendix',
  projectId: 2,
  projectName: 'Health Portal',
  status: 'COMPLETED',
}
const problems = {
  asOf: '2026-12-05',
  monitoredActivities: 2,
  rules: { noWorkDays: 7, lowProgressMinDays: 14, lowProgressPercent: 15, risingEstimatePercent: 5, risingEstimateMinimum: 1 },
  activities: [{
    activityId: 20,
    projectId: 2,
    activityNumber: 'EL-002',
    activityName: 'Terminology appendix',
    projectName: 'Health Portal',
    status: 'COMPLETED',
    volumeUnit: 'PAGES' as const,
    volumeUnitLabel: 'pages',
    responsibleTranslatorName: 'Maya Chen',
    daysSinceAssigned: 10,
    completedVolume: 3,
    estimatedTotalVolume: 12,
    previousEstimatedTotalVolume: 10,
    progressPercent: null,
    severity: 'HIGH' as const,
    signals: [{ code: 'RISING_ESTIMATE', severity: 'HIGH' as const, message: 'Estimated total rose by 20%.' }],
  }],
}

function renderPage(url = '/project-manager/progress') {
  return render(<MemoryRouter initialEntries={[url]}><ProjectManagerProgressPage /></MemoryRouter>)
}

describe('ProjectManagerProgressPage', () => {
  beforeEach(() => {
    vi.mocked(managerProgressApi.activities).mockResolvedValue({ activities: [first, second] })
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValue(problems)
  })
  afterEach(() => { cleanup(); vi.resetAllMocks() })

  it('lists activities with risk first and links each row to its activity page', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Activity monitoring' })).toBeInTheDocument()
    const rows = screen.getAllByRole('link', { name: /EL-00/ })
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveAttribute('href', '/project-manager/projects/2/activities/20')
    expect(rows[0]).toHaveTextContent('Estimated total rose by 20%.')
    expect(rows[1]).toHaveAttribute('href', '/project-manager/projects/1/activities/10')
    expect(screen.getByText('1 activity is high priority')).toBeInTheDocument()
  })

  it('filters by project, status and search without hiding the current filter context', async () => {
    renderPage('/project-manager/progress?project=1&status=IN_PROGRESS')

    expect(await screen.findByRole('link', { name: /EL-001/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /EL-002/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Project')).toHaveValue('1')
    expect(screen.getByLabelText('Status')).toHaveValue('IN_PROGRESS')

    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'appendix' } })
    expect(await screen.findByText('No activities match these filters')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Project'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } })
    expect(await screen.findByRole('link', { name: /EL-002/ })).toBeInTheDocument()
  })

  it('shows an explicit unknown value instead of zero when the estimate total is absent', async () => {
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValue({
      ...problems,
      activities: [{ ...problems.activities[0], estimatedTotalVolume: null }],
    })
    renderPage()

    const row = await screen.findByRole('link', { name: /EL-001/ })
    const facts = row.querySelector('.monitoring-activity-row__facts')
    expect(facts).not.toBeNull()
    expect(within(facts as HTMLElement).getByText('Not reported')).toBeInTheDocument()
    expect(screen.queryByText('0 pages')).not.toBeInTheDocument()
  })

  it('keeps the activity list usable when flags fail and restores risk ordering on refresh', async () => {
    vi.mocked(projectManagerApi.problemActivities).mockRejectedValueOnce(new Error('offline'))
    renderPage()
    expect(await screen.findByRole('link', { name: /EL-001/ })).toBeInTheDocument()
    expect(screen.getByText(/Risk flags could not be loaded/)).toBeInTheDocument()
    expect(screen.queryByText('No flagged activities')).not.toBeInTheDocument()
    expect(screen.queryByText('No risk flag')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(await screen.findByText('1 activity is high priority')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /EL-00/ })[0]).toHaveTextContent('EL-002')
  })

  it('shows an empty state when no activities exist', async () => {
    vi.mocked(managerProgressApi.activities).mockResolvedValue({ activities: [] })
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValue({ ...problems, activities: [], monitoredActivities: 0 })
    renderPage()

    expect(await screen.findByRole('heading', { name: 'No activities yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open projects' })).toHaveAttribute('href', '/project-manager/projects')
  })

  it('handles list errors and retries', async () => {
    vi.mocked(managerProgressApi.activities).mockRejectedValueOnce(new ApiError(404, 'Not found'))
    renderPage()

    expect(await screen.findByText(/Activities could not be loaded/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(managerProgressApi.activities).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('link', { name: /EL-001/ })).toBeInTheDocument()
  })
})
