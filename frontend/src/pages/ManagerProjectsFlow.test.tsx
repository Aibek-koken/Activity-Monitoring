import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { projectManagerApi, type ManagerActivity, type ManagerProject } from '../lib/api'
import { ManagerProjectsPage } from './ManagerProjectsPage'
import { ManagerProjectDetailPage } from './ManagerProjectDetailPage'
import { ManagerActivityDetailPage } from './ManagerActivityDetailPage'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', () => ({ projectManagerApi: {
  projects: vi.fn(), project: vi.fn(), createProject: vi.fn(), createActivity: vi.fn(),
  activity: vi.fn(), translators: vi.fn(), assignResponsible: vi.fn(),
} }))

const draft: ManagerActivity = {
  id: 11, number: 'EL-NEW-1', name: 'Supplier agreement', status: 'DRAFT',
  createdDate: '2026-11-26', startDate: '2026-11-27', dueDate: '2026-12-04',
  responsibleTranslatorId: null, responsibleTranslatorName: null,
}
const project: ManagerProject = {
  id: 7, name: 'New Legal Portal', createdDate: '2026-11-26', status: 'ACTIVE', activities: [draft],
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
    vi.mocked(projectManagerApi.translators).mockResolvedValue([{ id: 4, name: 'Maya Chen', initials: 'MC', activeResponsibleCount: 2 }])
  })
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('creates a project and opens its detail route', async () => {
    vi.mocked(projectManagerApi.createProject).mockResolvedValue({ ...project, activities: [] })
    renderAt('/project-manager/projects')
    fireEvent.change(screen.getByLabelText('Project name'), { target: { value: 'New Legal Portal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    await waitFor(() => expect(projectManagerApi.createProject).toHaveBeenCalledWith('New Legal Portal'))
    expect(await screen.findByText('New activity')).toBeInTheDocument()
  })

  it('creates a draft activity and opens its assignment page', async () => {
    vi.mocked(projectManagerApi.createActivity).mockResolvedValue(draft)
    renderAt('/project-manager/projects/7')
    await screen.findByText('New activity')
    fireEvent.change(screen.getByLabelText('Activity number'), { target: { value: draft.number } })
    fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: draft.name } })
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: draft.startDate } })
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: draft.dueDate } })
    fireEvent.click(screen.getByRole('button', { name: 'Create activity' }))
    await waitFor(() => expect(projectManagerApi.createActivity).toHaveBeenCalledWith(7, {
      number: draft.number, name: draft.name, startDate: draft.startDate, dueDate: draft.dueDate,
    }))
    expect(await screen.findByText('Assign responsible translator')).toBeInTheDocument()
  })

  it('assigns the first responsible translator on a draft', async () => {
    vi.mocked(projectManagerApi.assignResponsible).mockResolvedValue({ ...draft, status: 'ASSIGNED', responsibleTranslatorId: 4, responsibleTranslatorName: 'Maya Chen' })
    renderAt('/project-manager/projects/7/activities/11')
    await screen.findByText('Assign responsible translator')
    fireEvent.change(screen.getByLabelText('Translator'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Assign translator' }))
    await waitFor(() => expect(projectManagerApi.assignResponsible).toHaveBeenCalledWith(7, 11, 4))
    expect(await screen.findByRole('status')).toHaveTextContent('Maya Chen is now responsible')
  })
})
