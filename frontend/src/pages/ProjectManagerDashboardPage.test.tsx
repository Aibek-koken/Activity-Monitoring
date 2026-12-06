import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerDashboardPage } from './ProjectManagerDashboardPage'
import { ApiError, managerProgressApi, projectManagerApi } from '../lib/api'

vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ retry: vi.fn() }) }))
vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', async (original) => ({ ...await original<typeof import('../lib/api')>(), projectManagerApi: { projects: vi.fn(), dashboard: vi.fn(), problemActivities: vi.fn(), replaceTranslator: vi.fn(), createUser: vi.fn(), users: vi.fn(), updateUser: vi.fn(), deactivateUser: vi.fn() }, managerProgressApi: { progress: vi.fn() } }))

const assignments = [
  { activityId: 1, projectId: 5, activityNumber: 'EL-101', activityName: 'Policy', projectName: 'Portal', status: 'IN_PROGRESS', translators: [{ translatorId: 10, translatorName: 'Maya Chen', responsible: true, assignedDate: '2026-12-01' }] },
  { activityId: 2, projectId: 5, activityNumber: 'EL-102', activityName: 'Guide', projectName: 'Portal', status: 'IN_PROGRESS', translators: [{ translatorId: 20, translatorName: 'Noor Patel', responsible: false, assignedDate: '2026-12-02' }] },
]
const translators = [{ id: 10, name: 'Maya Chen', initials: 'MC', available: false, openActivities: 1 }, { id: 20, name: 'Noor Patel', initials: 'NP', available: true, openActivities: 1 }]

beforeEach(() => {
  vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [] })
  vi.mocked(projectManagerApi.dashboard).mockResolvedValue({ assignments, translators })
  vi.mocked(projectManagerApi.problemActivities).mockResolvedValue({ asOf: '2026-12-05', monitoredActivities: 2, rules: { noWorkDays: 7, lowProgressMinDays: 14, lowProgressPercent: 15, risingEstimatePercent: 5, risingEstimateMinimum: 1 }, activities: [{ activityId: 1, projectId: 5, activityNumber: 'EL-101', activityName: 'Policy', projectName: 'Portal', status: 'IN_PROGRESS', volumeUnit: 'WORDS', volumeUnitLabel: 'words', responsibleTranslatorName: 'Maya Chen', daysSinceAssigned: 4, completedVolume: 12, estimatedTotalVolume: null, previousEstimatedTotalVolume: null, progressPercent: null, severity: 'HIGH', signals: [{ code: 'NO_WORK', severity: 'HIGH', message: 'Needs attention.' }] }] })
  vi.mocked(managerProgressApi.progress).mockResolvedValue({ activity: { activityId: 1, activityNumber: 'EL-101', activityName: 'Policy', projectId: 5, projectName: 'Portal', status: 'IN_PROGRESS', createdDate: '2026-11-01', volumeUnitLabel: 'words' }, workedHours: null, translatedVolume: 12, reworkVolume: 0, workRecordCount: 2, knownHoursRecordCount: 0, missingHoursRecordCount: 2, reportingTranslatorCount: 1, lastRecordDate: '2026-12-02', latestEstimate: null })
  vi.mocked(projectManagerApi.replaceTranslator).mockResolvedValue(undefined)
  vi.mocked(projectManagerApi.users).mockResolvedValue({ users: [] })
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('manager staffing decision desk', () => {
  it('shows one contextual replacement surface and honest progress', async () => {
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Replace responsible translator' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Replace responsible translator' })).toHaveLength(1)
    expect(await screen.findAllByText('Not reported')).toHaveLength(3)
    expect(screen.getByText('12 words')).toBeInTheDocument()
    expect(screen.getByText('2 records without hours')).toBeInTheDocument()
    expect(screen.getByText('Needs attention.')).toBeInTheDocument()
    fireEvent.click(within(screen.getByRole('group', { name: 'Replacement candidates' })).getByRole('button', { name: /Noor Patel/ }))
    const context = screen.getByRole('heading', { name: 'Noor Patel’s other work' }).parentElement!
    expect(within(context).getByText(/EL-102 · Guide/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Replace with Noor Patel' }))
    expect(screen.getByRole('heading', { name: 'Replace the responsible translator?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement' }))
    await waitFor(() => expect(projectManagerApi.replaceTranslator).toHaveBeenCalledWith(1, 20))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Replace the responsible translator?' })).not.toBeInTheDocument())
  })

  it('keeps the replacement dialog open with the server reason when the assignment is rejected', async () => {
    vi.mocked(projectManagerApi.replaceTranslator).mockRejectedValueOnce(
      new ApiError(409, 'Translator has active assigned activities in your projects'),
    )
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Noor Patel/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Replace with Noor Patel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Translator has active assigned activities in your projects')
    expect(screen.getByRole('heading', { name: 'Replace the responsible translator?' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Staffing' })).toBeInTheDocument()
  })

  it('separates assignments, availability, and people into distinct views', async () => {
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    await screen.findByRole('tab', { name: /Assignments/ })
    expect(screen.getByRole('heading', { name: 'Activities' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Availability/ }))
    expect(screen.getByRole('heading', { name: 'Translator availability' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }))
    expect(screen.getByRole('heading', { name: 'Filter availability' })).toBeInTheDocument()
    expect(screen.getByLabelText('Project')).toBeInTheDocument()
    expect(screen.getByLabelText('Search activity')).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Activities in selected project' })).toBeInTheDocument()
    expect(screen.getByLabelText('Search translator')).toBeInTheDocument()
    expect(screen.getByLabelText('Availability')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))

    fireEvent.click(screen.getByRole('tab', { name: /People/ }))
    expect(screen.getByRole('heading', { name: 'People and accounts' })).toBeInTheDocument()
    expect(screen.getByLabelText('Role')).toBeInTheDocument()
    expect(screen.getByLabelText('Status')).toBeInTheDocument()
  })

  it('creates a user account and closes the dialog', async () => {
    vi.mocked(projectManagerApi.createUser).mockResolvedValue({
      id: 99, fullName: 'New Translator', email: 'new.translator@example.test', initials: 'NT', role: 'TRANSLATOR',
    })
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('tab', { name: /People/ }))
    expect(await screen.findByRole('heading', { name: 'People and accounts' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'New Translator' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new.translator@example.test' } })
    fireEvent.change(screen.getByLabelText('Initial password'), { target: { value: 'DemoPass123!' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create user' }))

    await waitFor(() => expect(projectManagerApi.createUser).toHaveBeenCalledWith({
      fullName: 'New Translator',
      email: 'new.translator@example.test',
      password: 'DemoPass123!',
      role: 'TRANSLATOR',
    }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Create user' })).not.toBeInTheDocument())
  })

  it('marks priority in the activity list and filters the list by it', async () => {
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    const highRow = await screen.findByRole('button', { name: /EL-101 · Policy/ })
    expect(within(highRow).getByText('High priority')).toBeInTheDocument()

    const priority = screen.getByRole('combobox', { name: 'Filter by priority' })
    fireEvent.change(priority, { target: { value: 'high' } })
    expect(screen.getByRole('button', { name: /EL-101 · Policy/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /EL-102 · Guide/ })).not.toBeInTheDocument()

    fireEvent.change(priority, { target: { value: 'none' } })
    expect(screen.queryByRole('button', { name: /EL-101 · Policy/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /EL-102 · Guide/ })).toBeInTheDocument()
  })
})
