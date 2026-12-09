import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ManagerActivityProgressPage } from './ManagerActivityProgressPage'
import { managerProgressApi, projectManagerApi } from '../lib/api'
import type { ManagerActivityProgress } from '../types/manager-progress'
import type { ManagerActivity } from '../lib/api'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../components/ManagerNavigation', () => ({
  managerNavigation: () => [],
  useManagerProjects: () => ({ projects: [], loading: false, error: '', reload: vi.fn() }),
  useManagerProject: () => ({
    project: { id: 1, name: 'Legal Portal', createdDate: '2026-11-01', status: 'ACTIVE', activities: [], responsibleChiefEditorId: null, responsibleChiefEditorName: null },
    loading: false,
    error: '',
    reload: vi.fn(),
  }),
}))
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  managerProgressApi: { progress: vi.fn() },
  projectManagerApi: { activity: vi.fn(), problemActivities: vi.fn() },
}))

const activity: ManagerActivity = {
  id: 10,
  number: 'EL-001',
  name: 'Legal translation',
  status: 'IN_PROGRESS',
  createdDate: '2026-11-01',
  startDate: '2026-11-01',
  dueDate: '2026-12-15',
  volumeUnit: 'PAGES',
  volumeUnitLabel: 'pages',
  responsibleTranslatorId: 5,
  responsibleTranslatorName: 'Maya Chen',
  assistantTranslators: [{ id: 6, name: 'Noor Patel' }],
}

const progress: ManagerActivityProgress = {
  activity: {
    activityId: 10,
    activityNumber: 'EL-001',
    activityName: 'Legal translation',
    projectId: 1,
    projectName: 'Legal Portal',
    status: 'IN_PROGRESS',
    createdDate: '2026-11-01',
    volumeUnit: 'PAGES',
    volumeUnitLabel: 'pages',
  },
  workedHours: '5.25',
  translatedVolume: 14.75,
  reworkVolume: 2.5,
  workRecordCount: 3,
  knownHoursRecordCount: 2,
  missingHoursRecordCount: 1,
  reportingTranslatorCount: 2,
  lastRecordDate: '2026-11-30',
  latestEstimate: {
    remainingVolume: '24.50',
    estimatedTotalVolume: '39.25',
    historicalEstimateAvailable: true,
    weekStartDate: '2026-11-30',
    updatedAt: '2026-11-30T09:00:00Z',
  },
  estimateHistory: [
    {
      remainingVolume: '24.50',
      estimatedTotalVolume: '39.25',
      historicalEstimateAvailable: true,
      weekStartDate: '2026-11-30',
      updatedAt: '2026-11-30T09:00:00Z',
    },
    {
      remainingVolume: '31.00',
      estimatedTotalVolume: '45.75',
      historicalEstimateAvailable: true,
      weekStartDate: '2026-11-23',
      updatedAt: '2026-11-23T08:30:00Z',
    },
  ],
}

function renderAt(section = 'progress') {
  return render(
    <MemoryRouter initialEntries={[`/project-manager/projects/1/activities/10/${section}`]}>
      <Routes>
        <Route path="/project-manager/projects/:projectId/activities/:activityId/progress" element={<ManagerActivityProgressPage section="progress" />} />
        <Route path="/project-manager/projects/:projectId/activities/:activityId/estimates" element={<ManagerActivityProgressPage section="estimates" />} />
        <Route path="/project-manager/projects/:projectId/activities/:activityId/assignment" element={<ManagerActivityProgressPage section="assignment" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ManagerActivityProgressPage', () => {
  beforeEach(() => {
    vi.mocked(managerProgressApi.progress).mockResolvedValue(progress)
    vi.mocked(projectManagerApi.activity).mockResolvedValue(activity)
    vi.mocked(projectManagerApi.problemActivities).mockResolvedValue({
      asOf: '2026-12-05',
      monitoredActivities: 1,
      rules: { noWorkDays: 7, lowProgressMinDays: 14, lowProgressPercent: 15, risingEstimatePercent: 5, risingEstimateMinimum: 1 },
      activities: [],
    })
  })
  afterEach(() => { cleanup(); vi.resetAllMocks() })

  it('shows one empty block and no metric cards when nothing is reported', async () => {
    vi.mocked(managerProgressApi.progress).mockResolvedValue({
      ...progress,
      workedHours: null,
      translatedVolume: null,
      reworkVolume: null,
      workRecordCount: 0,
      knownHoursRecordCount: 0,
      missingHoursRecordCount: 0,
      reportingTranslatorCount: 0,
      lastRecordDate: null,
      latestEstimate: null,
    })
    renderAt()

    expect(await screen.findByRole('heading', { name: 'No work reported yet' })).toBeInTheDocument()
    expect(screen.getByText(/Maya Chen \(MC\) is responsible/)).toBeInTheDocument()
    expect(screen.queryByText('Worked hours')).not.toBeInTheDocument()
    expect(screen.queryByText('Translated volume')).not.toBeInTheDocument()
  })

  it('renders only known cards and one Not reported row for partial data', async () => {
    vi.mocked(managerProgressApi.progress).mockResolvedValue({
      ...progress,
      workedHours: null,
      latestEstimate: null,
    })
    renderAt()

    expect(await screen.findByText('Translated volume')).toBeInTheDocument()
    expect(screen.getAllByText('Worked hours')).toHaveLength(1)
    const missing = screen.getByLabelText('Not reported yet')
    expect(within(missing).getByText('Worked hours')).toBeInTheDocument()
    expect(within(missing).getByText('Remaining volume')).toBeInTheDocument()
  })

  it('keeps a real zero as zero with its unit', async () => {
    vi.mocked(managerProgressApi.progress).mockResolvedValue({
      ...progress,
      translatedVolume: 0,
      reworkVolume: 0,
    })
    renderAt()

    expect(await screen.findByText('Translated volume')).toBeInTheDocument()
    const card = screen.getByText('Translated volume').closest('article')!
    expect(within(card).getByText('0')).toBeInTheDocument()
    expect(within(card).getByText('pages')).toBeInTheDocument()
  })

  it('renders every recorded weekly estimate newest first without inventing a trend', async () => {
    renderAt('estimates')

    expect(await screen.findByRole('heading', { name: 'Weekly estimate history' })).toBeInTheDocument()
    expect(screen.getByText(/24.50/)).toBeInTheDocument()
    expect(screen.getByText(/31/)).toBeInTheDocument()
    expect(screen.getByText(/2 recorded weeks are shown, newest first/)).toBeInTheDocument()
    expect(screen.queryByText(/backlog/)).not.toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('shows the assignment and links to the staffing desk', async () => {
    renderAt('assignment')

    expect(await screen.findByText('Maya Chen')).toBeInTheDocument()
    expect(screen.getByText('Noor Patel')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open in staffing/ })).toHaveAttribute(
      'href', '/project-manager/staffing?activity=10',
    )
  })

  it('handles access errors and retries', async () => {
    vi.mocked(managerProgressApi.progress).mockRejectedValueOnce(new Error('offline'))
    renderAt()

    expect(await screen.findByText(/Activity progress could not be loaded/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(managerProgressApi.progress).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Translated volume')).toBeInTheDocument()
  })
})
