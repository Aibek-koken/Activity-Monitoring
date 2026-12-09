import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerEditorsPage } from './ProjectManagerEditorsPage'
import { ApiError, managerEditorApi, projectManagerApi, type ManagerProject } from '../lib/api'
import type { ManagerEditor, ManagerProjectEditors, ManagerOpenReview } from '../types/manager-editor'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  projectManagerApi: { projects: vi.fn() },
  managerEditorApi: { projectEditors: vi.fn(), openReviews: vi.fn(), assign: vi.fn(), transfer: vi.fn() },
}))

const editor: ManagerEditor = {
  editorId: 1, fullName: 'Elias Brooks', initials: 'EB', active: true, capacityStatus: 'OVERLOADED',
  workload: { openCount: 3, knownExpectedHours: 18, availableWeeklyHours: 15, remainingHours: -3, missingEstimateCount: 0, completeForecast: true },
}
const candidate: ManagerEditor = {
  ...editor, editorId: 2, fullName: 'Sofia Bianchi', initials: 'SB', capacityStatus: 'AVAILABLE',
  workload: { openCount: 1, knownExpectedHours: 4, availableWeeklyHours: 20, remainingHours: 16, missingEstimateCount: 0, completeForecast: true },
}
const unknown: ManagerEditor = {
  ...candidate, editorId: 3, fullName: 'Unknown Editor', capacityStatus: 'UNKNOWN',
  workload: { openCount: 2, knownExpectedHours: 3, missingEstimateCount: 1, completeForecast: false },
}
const project: ManagerProjectEditors = {
  projectId: 10, projectName: 'Legal Portal', assignedEditors: [{ editor, responsible: true }], candidates: [candidate, unknown],
}
const summary: ManagerProject = {
  id: project.projectId, name: project.projectName, createdDate: '2026-11-30', activities: [], status: 'ACTIVE',
  responsibleChiefEditorId: editor.editorId, responsibleChiefEditorName: editor.fullName, additionalChiefEditors: [],
}
const review: ManagerOpenReview = {
  reviewId: 20, activityId: 30, activityNumber: 'EL-001', activityName: 'Legal translation', cycleNumber: 1,
  kind: 'FINAL', editorId: 1, editorName: editor.fullName, expectedCheckingHours: 2, submittedAt: '2026-11-30T10:00:00Z',
}

describe('ProjectManagerEditorsPage', () => {
  beforeEach(() => {
    vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [summary] })
    vi.mocked(managerEditorApi.projectEditors).mockResolvedValue(project)
    vi.mocked(managerEditorApi.openReviews).mockResolvedValue({ reviews: [review] })
    vi.mocked(managerEditorApi.assign).mockResolvedValue({ editor: candidate, responsible: false })
    vi.mocked(managerEditorApi.transfer).mockResolvedValue({ reviewId: 20, previousEditorId: 1, editorId: 2, managerId: 5, transferredAt: '2026-11-30T11:00:00Z' })
  })
  afterEach(() => { cleanup(); vi.resetAllMocks() })

  it('shows the project assignment list before opening a project', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Projects and assigned editors' })).toBeInTheDocument()
    expect(managerEditorApi.projectEditors).not.toHaveBeenCalled()
    expect(screen.getByText(/Responsible: Elias Brooks/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Legal Portal/ }))
    expect(await screen.findByText('Assigned editors')).toBeInTheDocument()
  })

  it('shows actual queue metrics and excludes unknown capacity from assignment choices', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    expect(await screen.findByText('Elias Brooks')).toBeInTheDocument()
    expect(screen.getByText('Overloaded')).toBeInTheDocument()
    expect(screen.getByText('Weekly availability has not been reported.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Assign Sofia Bianchi' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Assign Unknown Editor' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Available only'))
    expect(screen.queryByText('Unknown Editor')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search candidates'), { target: { value: 'absent' } })
    expect(screen.getByText('No editors match these filters.')).toBeInTheDocument()
  })

  it('confirms assignment and reloads the project', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Assign Sofia Bianchi' }))
    expect(managerEditorApi.assign).not.toHaveBeenCalled()
    vi.mocked(managerEditorApi.projectEditors).mockResolvedValue({ ...project, assignedEditors: [...project.assignedEditors, { editor: candidate, responsible: false }], candidates: [unknown] })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(managerEditorApi.assign).toHaveBeenCalledWith(10, 2))
    expect(await screen.findByText('Additional editor', { exact: true })).toBeInTheDocument()
    expect(screen.getByText(/was assigned as an additional editor/)).toBeInTheDocument()
    vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [{ ...summary, additionalChiefEditors: [{ id: 2, name: candidate.fullName }] }] })
    fireEvent.click(screen.getByRole('button', { name: 'All projects' }))
    expect(await screen.findByText(/Responsible: Elias Brooks · Supporting: Sofia Bianchi/)).toBeInTheDocument()
  })

  it('disables confirmation while an assignment is in flight', async () => {
    let finish!: (value: Awaited<ReturnType<typeof managerEditorApi.assign>>) => void
    vi.mocked(managerEditorApi.assign).mockImplementation(() => new Promise((resolve) => { finish = resolve }))
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Assign Sofia Bianchi' }))
    const confirmation = within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' })
    fireEvent.click(confirmation)
    expect(confirmation).toBeDisabled()
    fireEvent.click(confirmation)
    expect(managerEditorApi.assign).toHaveBeenCalledTimes(1)
    finish({ editor: candidate, responsible: false })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('retries a failed detail request without presenting empty staffing data', async () => {
    vi.mocked(managerEditorApi.openReviews).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText('No open reviews in this project.')).not.toBeInTheDocument()
    vi.mocked(managerEditorApi.openReviews).mockResolvedValue({ reviews: [] })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No open reviews in this project.')).toBeInTheDocument()
    expect(screen.getByText(editor.fullName)).toBeInTheDocument()
  })

  it('transfers only after confirmation with the expected current editor', async () => {
    vi.mocked(managerEditorApi.projectEditors).mockResolvedValue({ ...project, assignedEditors: [...project.assignedEditors, { editor: candidate, responsible: false }], candidates: [unknown] })
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    fireEvent.change(await screen.findByLabelText('Transfer EL-001 to'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Transfer' }))
    expect(managerEditorApi.transfer).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(managerEditorApi.transfer).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Transfer' }))
    vi.mocked(managerEditorApi.openReviews).mockResolvedValue({ reviews: [{ ...review, editorId: 2, editorName: candidate.fullName }] })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(managerEditorApi.transfer).toHaveBeenCalledWith(10, 20, 2, 1))
    expect(await screen.findByText('Current editor: Sofia Bianchi')).toBeInTheDocument()
  })

  it('explains a capacity conflict and refreshes stale choices before another assignment', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Assign Sofia Bianchi' }))
    vi.mocked(managerEditorApi.assign).mockRejectedValueOnce(new ApiError(409, 'Chief Editor has no confirmed spare capacity'))
    vi.mocked(managerEditorApi.projectEditors).mockResolvedValue({ ...project, candidates: [unknown] })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chief Editor has no confirmed spare capacity')
    expect(await screen.findByText('No candidate has confirmed spare capacity.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Assign Sofia Bianchi' })).not.toBeInTheDocument()
  })

  it('shows the no-project state', async () => {
    vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [] })
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    expect(await screen.findByText('No projects yet')).toBeInTheDocument()
    expect(managerEditorApi.projectEditors).not.toHaveBeenCalled()
  })

  it('allows retry after a project fetch fails', async () => {
    vi.mocked(projectManagerApi.projects).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [summary] })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Legal Portal')).toBeInTheDocument()
  })
})
