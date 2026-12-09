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
  vi.mocked(projectManagerApi.problemActivities).mockResolvedValue({ asOf: '2026-12-05', monitoredActivities: 2, rules: { noWorkDays: 7, lowProgressMinDays: 14, lowProgressPercent: 15, risingEstimatePercent: 5, risingEstimateMinimum: 1 }, activities: [{ activityId: 1, projectId: 5, activityNumber: 'EL-101', activityName: 'Policy', projectName: 'Portal', status: 'IN_PROGRESS', volumeUnit: 'PAGES', volumeUnitLabel: 'pages', responsibleTranslatorName: 'Maya Chen', daysSinceAssigned: 4, completedVolume: 12, estimatedTotalVolume: null, previousEstimatedTotalVolume: null, progressPercent: null, severity: 'HIGH', signals: [{ code: 'NO_WORK', severity: 'HIGH', message: 'Needs attention.' }] }] })
  vi.mocked(managerProgressApi.progress).mockResolvedValue({ activity: { activityId: 1, activityNumber: 'EL-101', activityName: 'Policy', projectId: 5, projectName: 'Portal', status: 'IN_PROGRESS', createdDate: '2026-11-01', volumeUnitLabel: 'pages' }, workedHours: null, translatedVolume: 12, reworkVolume: 0, workRecordCount: 2, knownHoursRecordCount: 0, missingHoursRecordCount: 2, reportingTranslatorCount: 1, lastRecordDate: '2026-12-02', latestEstimate: null })
  vi.mocked(projectManagerApi.replaceTranslator).mockResolvedValue(undefined)
  vi.mocked(projectManagerApi.users).mockResolvedValue({ users: [] })
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('manager staffing decision desk', () => {
  it('searches projects inside the project picker and keeps the activity list scoped', async () => {
    vi.mocked(projectManagerApi.dashboard).mockResolvedValue({ assignments: [
      ...assignments,
      { ...assignments[0], activityId: 3, projectId: 8, activityNumber: 'EL-201', activityName: 'Contract', projectName: 'Legal Office' },
    ], translators })
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    expect(await screen.findByRole('button', { name: /EL-201/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /All projects/ }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search projects' }), { target: { value: 'Legal' } })
    expect(screen.getByRole('button', { name: /Legal Office.*1 activities/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Portal.*2 activities/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Legal Office.*1 activities/ }))
    expect(screen.getByRole('button', { name: /EL-201/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /EL-101/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/ }))
    expect(screen.getByRole('button', { name: /EL-101/ })).toBeInTheDocument()
  })

  it('shows one contextual replacement surface and honest progress', async () => {
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Replace responsible translator' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Replace responsible translator' })).toHaveLength(1)
    expect(await screen.findAllByText('Not reported')).toHaveLength(3)
    expect(screen.getByText('12 pages')).toBeInTheDocument()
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
    expect(screen.getByLabelText('Search translator')).toBeInTheDocument()
    expect(screen.getByLabelText('Project')).toBeInTheDocument()
    expect(screen.getByLabelText('Activity')).toBeInTheDocument()
    expect(screen.getByLabelText('Availability')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /People/ }))
    expect(screen.getByRole('heading', { name: 'People and accounts' })).toBeInTheDocument()
    expect(screen.getByLabelText('Role')).toBeInTheDocument()
    expect(screen.getByLabelText('Status')).toBeInTheDocument()
  })

  it('opens translator work and confirms leaving Staffing for an activity', async () => {
    vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [{
      id: 5, name: 'Portal', createdDate: '2026-11-01', status: 'ACTIVE', responsibleChiefEditorId: null, responsibleChiefEditorName: null,
      activities: [
        { id: 1, number: 'EL-101', name: 'Policy', status: 'IN_PROGRESS', createdDate: '2026-11-01', startDate: '2026-12-01', dueDate: '2026-12-10', volumeUnit: 'PAGES', volumeUnitLabel: 'pages', responsibleTranslatorId: 10, responsibleTranslatorName: 'Maya Chen', assistantTranslators: [] },
        { id: 2, number: 'EL-102', name: 'Guide', status: 'IN_PROGRESS', createdDate: '2026-11-01', startDate: '2026-12-05', dueDate: '2026-12-12', volumeUnit: 'PAGES', volumeUnitLabel: 'pages', responsibleTranslatorId: null, responsibleTranslatorName: null, assistantTranslators: [{ id: 20, name: 'Noor Patel' }] },
      ],
    }] })
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('tab', { name: /Availability/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Noor Patel' }))
    const detail = screen.getByRole('dialog', { name: 'Noor Patel' })
    expect(within(detail).getByText(/EL-102 · Guide/)).toBeInTheDocument()
    expect(within(detail).getByText(/Portal · Supporting/)).toBeInTheDocument()
    fireEvent.click(within(detail).getByRole('button', { name: 'View activity' }))
    expect(screen.getByRole('dialog', { name: 'Go to another page?' })).toHaveTextContent('You will leave Staffing')
    fireEvent.click(screen.getByRole('button', { name: 'Stay here' }))
    expect(screen.getByRole('dialog', { name: 'Noor Patel' })).toBeInTheDocument()
  })

  it('highlights a created user in People after refresh', async () => {
    const created = { id: 99, fullName: 'New Translator', email: 'new.translator@example.test', initials: 'NT', role: 'TRANSLATOR' as const }
    vi.mocked(projectManagerApi.createUser).mockResolvedValue(created)
    vi.mocked(projectManagerApi.users).mockResolvedValue({ users: [{ ...created, active: true, assignmentCount: 0, responsibleCount: 0 }] })
    render(<MemoryRouter><ProjectManagerDashboardPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('tab', { name: /People/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Create user' }))
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: created.fullName } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: created.email } })
    fireEvent.change(screen.getByLabelText('Initial password'), { target: { value: 'DemoPass123!' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create user' }))
    await waitFor(() => expect(document.getElementById('staffing-user-99')).toHaveAttribute('data-flash-badge', 'Created'))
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
