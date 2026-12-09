import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { projectManagerApi, type ManagerActivity, type ManagerProject } from '../lib/api'
import { ManagerProjectsPage } from './ManagerProjectsPage'
import { ManagerProjectDetailPage } from './ManagerProjectDetailPage'
import { ManagerActivityDetailPage } from './ManagerActivityDetailPage'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', () => ({ ApiError: class ApiError extends Error {}, projectManagerApi: {
  projects: vi.fn(), project: vi.fn(), createProject: vi.fn(), updateProject: vi.fn(),
  createActivity: vi.fn(), updateActivity: vi.fn(), activity: vi.fn(), translators: vi.fn(),
  chiefEditors: vi.fn(), assignInitialTeam: vi.fn(), addAssistant: vi.fn(), removeAssistant: vi.fn(),
} }))

const translator = { id: 4, name: 'Maya Chen', initials: 'MC', activeResponsibleCount: 2, activeAssistantCount: 1 }
const assistant = { id: 5, name: 'Ravi Anand', initials: 'RA', activeResponsibleCount: 1, activeAssistantCount: 2 }
const chiefEditor = { id: 9, name: 'Sofia Bianchi', initials: 'SB', responsibleProjectCount: 2, assignedProjectCount: 3, openReviewCount: 4 }

const draft: ManagerActivity = {
  id: 11, number: 'EL-NEW-1', name: 'Supplier agreement', status: 'DRAFT',
  createdDate: '2026-11-26', startDate: '2026-11-27', dueDate: '2026-12-04',
  volumeUnit: 'PAGES', volumeUnitLabel: 'pages',
  responsibleTranslatorId: null, responsibleTranslatorName: null, assistantTranslators: [],
}
const project: ManagerProject = {
  id: 7, name: 'New Legal Portal', createdDate: '2026-11-26', status: 'ACTIVE', activities: [draft],
  responsibleChiefEditorId: 9, responsibleChiefEditorName: 'Sofia Bianchi', additionalChiefEditors: [],
}

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/project-manager/projects" element={<ManagerProjectsPage />} />
    <Route path="/project-manager/projects/:projectId" element={<ManagerProjectDetailPage />} />
    <Route path="/project-manager/projects/:projectId/activities/:activityId" element={<ManagerActivityDetailPage />} />
  </Routes></MemoryRouter>)
}

describe('Project Manager project flow', () => {
  beforeEach(() => {
    vi.mocked(projectManagerApi.projects).mockResolvedValue({ projects: [project] })
    vi.mocked(projectManagerApi.project).mockResolvedValue(project)
    vi.mocked(projectManagerApi.activity).mockResolvedValue(draft)
    vi.mocked(projectManagerApi.translators).mockResolvedValue([translator, assistant])
    vi.mocked(projectManagerApi.chiefEditors).mockResolvedValue([chiefEditor])
  })
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('creates a project with a responsible Chief Editor and keeps the project list visible', async () => {
    vi.mocked(projectManagerApi.createProject).mockResolvedValue({ ...project, activities: [] })
    renderAt('/project-manager/projects')
    fireEvent.click(screen.getByRole('button', { name: 'New project' }))
    fireEvent.change(screen.getByLabelText('Project name'), { target: { value: 'New Legal Portal' } })
    fireEvent.change(await screen.findByLabelText('Responsible Chief Editor'), { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    await waitFor(() => expect(projectManagerApi.createProject).toHaveBeenCalledWith('New Legal Portal', 9))
    expect(await screen.findByRole('link', { name: /New Legal Portal/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Projects' })).toBeInTheDocument()
  })

  it('creates a draft activity without a team and opens its assignment page', async () => {
    vi.mocked(projectManagerApi.createActivity).mockResolvedValue(draft)
    renderAt('/project-manager/projects/7')
    fireEvent.change(await screen.findByLabelText('Activity number'), { target: { value: draft.number } })
    fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: draft.name } })
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: draft.startDate } })
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: draft.dueDate } })
    fireEvent.click(screen.getByRole('button', { name: 'Save draft activity' }))
    await waitFor(() => expect(projectManagerApi.createActivity).toHaveBeenCalledWith(7, {
      number: draft.number, name: draft.name, startDate: draft.startDate, dueDate: draft.dueDate,
      responsibleTranslatorId: null, assistantTranslatorIds: [], volumeUnit: 'PAGES',
    }))
    expect(await screen.findByRole('button', { name: 'Assign team' })).toBeInTheDocument()
  })

  it('creates an activity with a chosen volume unit', async () => {
    vi.mocked(projectManagerApi.createActivity).mockResolvedValue({ ...draft, volumeUnit: 'WORDS', volumeUnitLabel: 'words' })
    renderAt('/project-manager/projects/7')
    fireEvent.change(await screen.findByLabelText('Activity number'), { target: { value: 'EL-WORDS-1' } })
    fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: 'Word-counted text' } })
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: draft.startDate } })
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: draft.dueDate } })
    fireEvent.change(screen.getByLabelText('Volume unit'), { target: { value: 'WORDS' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save draft activity' }))
    await waitFor(() => expect(projectManagerApi.createActivity).toHaveBeenCalledWith(7, {
      number: 'EL-WORDS-1', name: 'Word-counted text', startDate: draft.startDate, dueDate: draft.dueDate,
      responsibleTranslatorId: null, assistantTranslatorIds: [], volumeUnit: 'WORDS',
    }))
  })

  it('creates an activity together with its responsible and assisting translators', async () => {
    vi.mocked(projectManagerApi.createActivity).mockResolvedValue({ ...draft, status: 'ASSIGNED', responsibleTranslatorId: 4, responsibleTranslatorName: 'Maya Chen' })
    renderAt('/project-manager/projects/7')
    fireEvent.change(await screen.findByLabelText('Activity number'), { target: { value: draft.number } })
    fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: draft.name } })
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: draft.startDate } })
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: draft.dueDate } })
    fireEvent.change(screen.getByLabelText('Responsible translator'), { target: { value: '4' } })
    fireEvent.click(screen.getByText('Supporting translators'))
    fireEvent.click(await screen.findByRole('checkbox', { name: /Ravi Anand/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create and assign' }))
    await waitFor(() => expect(projectManagerApi.createActivity).toHaveBeenCalledWith(7, {
      number: draft.number, name: draft.name, startDate: draft.startDate, dueDate: draft.dueDate,
      responsibleTranslatorId: 4, assistantTranslatorIds: [5], volumeUnit: 'PAGES',
    }))
  })

  it('edits activity details and manages assisting translators', async () => {
    const assigned: ManagerActivity = { ...draft, status: 'ASSIGNED', responsibleTranslatorId: 4, responsibleTranslatorName: 'Maya Chen' }
    vi.mocked(projectManagerApi.activity).mockResolvedValue(assigned)
    vi.mocked(projectManagerApi.updateActivity).mockResolvedValue({ ...assigned, name: 'Updated agreement' })
    vi.mocked(projectManagerApi.addAssistant).mockResolvedValue({ ...assigned, assistantTranslators: [{ id: 5, name: 'Ravi Anand' }] })
    renderAt('/project-manager/projects/7/activities/11')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit activity' }))
    fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: 'Updated agreement' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save activity' }))
    await waitFor(() => expect(projectManagerApi.updateActivity).toHaveBeenCalledWith(7, 11, expect.objectContaining({ name: 'Updated agreement' })))
    fireEvent.change(await screen.findByLabelText('Add supporting translator'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add assistant' }))
    await waitFor(() => expect(projectManagerApi.addAssistant).toHaveBeenCalledWith(7, 11, 5))
  })
})
