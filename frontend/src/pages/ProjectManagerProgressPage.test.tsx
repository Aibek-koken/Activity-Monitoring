import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerProgressPage } from './ProjectManagerProgressPage'
import { ApiError, managerProgressApi } from '../lib/api'
import type { ManagerActivityProgress, ManagerActivitySummary } from '../types/manager-progress'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  managerProgressApi: { activities: vi.fn(), progress: vi.fn() },
}))

const first: ManagerActivitySummary = { activityId: 10, activityNumber: 'EL-001', activityName: 'Legal translation', projectId: 1, projectName: 'Legal Portal', status: 'IN_PROGRESS', createdDate: '2026-11-01' }
const second: ManagerActivitySummary = { ...first, activityId: 20, activityNumber: 'EL-002', activityName: 'Terminology appendix', projectId: 2, projectName: 'Health Portal', status: 'COMPLETED' }
const progress: ManagerActivityProgress = {
  activity: first, workedHours: '5.25', translatedVolume: 14.75, reworkVolume: 2.5, workRecordCount: 3,
  knownHoursRecordCount: 2, missingHoursRecordCount: 1, reportingTranslatorCount: 2, lastRecordDate: '2026-11-30',
  latestEstimate: { remainingVolume: '24.50', weekStartDate: '2026-11-30', updatedAt: '2026-11-30T09:00:00Z' },
}

describe('ProjectManagerProgressPage', () => {
  beforeEach(() => {
    vi.mocked(managerProgressApi.activities).mockResolvedValue({ activities: [first, second] })
    vi.mocked(managerProgressApi.progress).mockImplementation(async (id) => ({ ...progress, activity: id === 20 ? second : first }))
  })
  afterEach(() => { cleanup(); vi.resetAllMocks() })

  it('opens the selected activity from a manager risk deep link', async () => {
    render(<MemoryRouter initialEntries={['/project-manager/progress?activity=20']}><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: second.activityName }, { timeout: 5000 })).toBeInTheDocument()
    expect(managerProgressApi.progress).toHaveBeenCalledWith(20)
  })

  it('renders recorded values, partial hours and honest volume labels', async () => {
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: first.activityName })).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Worked hours' })).getByText('5.25')).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Translated volume' })).getByText('14.75')).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Remaining volume' })).getByText('24.50')).toBeInTheDocument()
    expect(within(screen.getByRole('article', { name: 'Rework volume' })).getByText('2.50')).toBeInTheDocument()
    expect(screen.getByText(/Partial total/)).toBeInTheDocument()
    expect(screen.getByText(/not verified unique text/)).toBeInTheDocument()
  })

  it('preserves unknown values when the API omits nullable fields', async () => {
    vi.mocked(managerProgressApi.progress).mockResolvedValue({ activity: first, workRecordCount: 0, knownHoursRecordCount: 0, missingHoursRecordCount: 0, reportingTranslatorCount: 0 })
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: first.activityName })).toBeInTheDocument()
    for (const name of ['Worked hours', 'Translated volume', 'Remaining volume', 'Rework volume']) {
      expect(within(screen.getByRole('article', { name })).getByText('Unknown')).toBeInTheDocument()
    }
    expect(screen.getByText('No weekly estimate has been submitted.')).toBeInTheDocument()
  })

  it('keeps actual zero distinct from unknown', async () => {
    vi.mocked(managerProgressApi.progress).mockResolvedValue({ ...progress, workedHours: 0, reworkVolume: '0', latestEstimate: { ...progress.latestEstimate!, remainingVolume: 0 } })
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: first.activityName })).toBeInTheDocument()
    for (const name of ['Worked hours', 'Remaining volume', 'Rework volume']) {
      expect(within(screen.getByRole('article', { name })).getByText('0')).toBeInTheDocument()
    }
  })

  it('filters by project and loads the matching activity', async () => {
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: first.activityName })
    fireEvent.change(screen.getByLabelText('Project', { exact: true }), { target: { value: '2' } })
    expect(await screen.findByRole('heading', { name: second.activityName })).toBeInTheDocument()
    expect(managerProgressApi.progress).toHaveBeenLastCalledWith(20)
    expect(screen.queryByRole('heading', { name: first.activityName })).not.toBeInTheDocument()
  })

  it('searches and filters status, then clears filters', async () => {
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: first.activityName })
    fireEvent.change(screen.getByLabelText('Status', { exact: true }), { target: { value: 'COMPLETED' } })
    expect(await screen.findByRole('heading', { name: second.activityName })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'EL-001' } })
    expect(screen.getByText('No activities match your filters.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByRole('heading', { name: first.activityName })).toBeInTheDocument()
  })

  it('switches the activity and refreshes its data', async () => {
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: first.activityName })
    fireEvent.change(screen.getByLabelText('Activity', { exact: true }), { target: { value: '20' } })
    await screen.findByRole('heading', { name: second.activityName })
    vi.mocked(managerProgressApi.progress).mockResolvedValue({ ...progress, activity: second, workedHours: 12 })
    fireEvent.click(screen.getByRole('button', { name: 'Refresh progress' }))
    await waitFor(() => expect(within(screen.getByRole('article', { name: 'Worked hours' })).getByText('12')).toBeInTheDocument())
  })

  it('shows the empty activity state without requesting detail', async () => {
    vi.mocked(managerProgressApi.activities).mockResolvedValue({ activities: [] })
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByText('No activities yet')).toBeInTheDocument()
    expect(managerProgressApi.progress).not.toHaveBeenCalled()
  })

  it('handles list errors and retries', async () => {
    vi.mocked(managerProgressApi.activities).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry activities' }))
    expect(await screen.findByRole('heading', { name: first.activityName })).toBeInTheDocument()
  })

  it('handles detail access errors without showing stale data', async () => {
    vi.mocked(managerProgressApi.progress).mockRejectedValueOnce(new ApiError(404, 'missing'))
    render(<MemoryRouter><ProjectManagerProgressPage /></MemoryRouter>)
    expect(await screen.findByText('This activity is no longer available in your projects.')).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: 'Worked hours' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry progress' }))
    expect(await screen.findByRole('heading', { name: first.activityName })).toBeInTheDocument()
  })
})
