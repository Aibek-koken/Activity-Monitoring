import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectManagerEditorsPage } from './ProjectManagerEditorsPage'
import { managerEditorApi } from '../lib/api'
import type { ManagerEditor, ManagerProjectEditors, ManagerOpenReview } from '../types/manager-editor'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  managerEditorApi: { projects: vi.fn(), projectEditors: vi.fn(), openReviews: vi.fn(), assign: vi.fn(), transfer: vi.fn() },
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
const review: ManagerOpenReview = {
  reviewId: 20, activityId: 30, activityNumber: 'EL-001', activityName: 'Legal translation', cycleNumber: 1,
  kind: 'FINAL', editorId: 1, editorName: editor.fullName, expectedCheckingHours: 2, submittedAt: '2026-11-30T10:00:00Z',
}

describe('ProjectManagerEditorsPage', () => {
  beforeEach(() => {
    vi.mocked(managerEditorApi.projects).mockResolvedValue({ projects: [project] })
    vi.mocked(managerEditorApi.projectEditors).mockResolvedValue(project)
    vi.mocked(managerEditorApi.openReviews).mockResolvedValue({ reviews: [review] })
    vi.mocked(managerEditorApi.assign).mockResolvedValue({ editor: candidate, responsible: false })
    vi.mocked(managerEditorApi.transfer).mockResolvedValue({ reviewId: 20, previousEditorId: 1, editorId: 2, managerId: 5, transferredAt: '2026-11-30T11:00:00Z' })
  })
  afterEach(() => { cleanup(); vi.resetAllMocks() })

  it('shows the project assignment list before opening a project', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Projects and assigned editors' })).toBeInTheDocument()
    expect(screen.getByText(/Responsible: Elias Brooks/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Legal Portal/ }))
    expect(await screen.findByText('Assigned editors')).toBeInTheDocument()
  })

  it('shows actual queue metrics and excludes unknown capacity from assignment choices', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    expect(await screen.findByText('Elias Brooks')).toBeInTheDocument()
    expect(screen.getByText('Overloaded')).toBeInTheDocument()
    expect(screen.getByText('Forecast incomplete — spare capacity is not confirmed.')).toBeInTheDocument()
    const picker = screen.getByLabelText('Choose additional editor')
    expect(within(picker).getByRole('option', { name: candidate.fullName })).toBeInTheDocument()
    expect(within(picker).queryByRole('option', { name: unknown.fullName })).not.toBeInTheDocument()
  })

  it('confirms assignment and reloads the project', async () => {
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Legal Portal/ }))
    fireEvent.change(await screen.findByLabelText('Choose additional editor'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Assign editor' }))
    expect(managerEditorApi.assign).not.toHaveBeenCalled()
    vi.mocked(managerEditorApi.projectEditors).mockResolvedValue({ ...project, assignedEditors: [...project.assignedEditors, { editor: candidate, responsible: false }], candidates: [unknown] })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(managerEditorApi.assign).toHaveBeenCalledWith(10, 2))
    expect(await screen.findByText('Additional editor', { exact: true })).toBeInTheDocument()
    expect(screen.getByText(/was assigned as an additional editor/)).toBeInTheDocument()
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

  it('shows the no-project state', async () => {
    vi.mocked(managerEditorApi.projects).mockResolvedValue({ projects: [] })
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    expect(await screen.findByText('No projects yet')).toBeInTheDocument()
    expect(managerEditorApi.projectEditors).not.toHaveBeenCalled()
  })

  it('allows retry after a project fetch fails', async () => {
    vi.mocked(managerEditorApi.projects).mockRejectedValueOnce(new Error('offline'))
    render(<MemoryRouter><ProjectManagerEditorsPage /></MemoryRouter>)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    vi.mocked(managerEditorApi.projects).mockResolvedValue({ projects: [project] })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Legal Portal')).toBeInTheDocument()
  })
})
