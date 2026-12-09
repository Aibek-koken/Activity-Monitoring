import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ManagerNewActivityPage } from './ManagerNewActivityPage'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../components/PageTemplate', () => ({ PageTemplate: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../components/ManagerNavigation', () => ({ managerNavigation: () => [], useManagerProject: () => ({ project: { id: 7, name: 'Test project' }, loading: false, error: '', reload: vi.fn() }) }))
vi.mock('../components/UnsavedChanges', () => ({ useUnsavedChanges: vi.fn() }))
vi.mock('./ManagerProjectActivitiesPage', () => ({ projectSections: () => [] }))
vi.mock('../lib/api', () => ({ ApiError: class ApiError extends Error {}, projectManagerApi: { translators: vi.fn().mockResolvedValue([]), createActivity: vi.fn() } }))

function field(id: string) { return document.getElementById(`activity-${id}`) as HTMLInputElement }

function renderPage() {
  render(<MemoryRouter initialEntries={['/project-manager/projects/7/activities/new']}><Routes><Route path="/project-manager/projects/:projectId/activities/new" element={<ManagerNewActivityPage />} /></Routes></MemoryRouter>)
}

describe('new activity validation', () => {
  afterEach(cleanup)
  it('marks each empty field, focuses the first one, and clears errors as fields are fixed', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Save draft activity' }))
    expect(field('number')).toHaveFocus()
    for (const id of ['number', 'name', 'start-date', 'due-date']) expect(field(id)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Choose a due date.')).toBeInTheDocument()
    fireEvent.change(field('number'), { target: { value: 'EL-1' } })
    expect(field('number')).toHaveAttribute('aria-invalid', 'false')
  })

  it('shows a date range error on the due date', () => {
    renderPage()
    fireEvent.change(field('number'), { target: { value: 'EL-2' } })
    fireEvent.change(field('name'), { target: { value: 'Translation' } })
    fireEvent.change(field('start-date'), { target: { value: '2026-12-10' } })
    fireEvent.change(field('due-date'), { target: { value: '2026-12-09' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save draft activity' }))
    expect(field('due-date')).toHaveFocus()
    expect(screen.getByText('Due date must be on or after the start date.')).toBeInTheDocument()
  })
})
