import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { projectManagerApi, type ManagerChiefEditorOption, type ManagerProject } from '../lib/api'
import { ManagerEditorStaffing } from './ManagerEditorStaffing'

vi.mock('../lib/api', () => ({ ApiError: class ApiError extends Error {}, projectManagerApi: {
  setProjectEditors: vi.fn(),
} }))

const editors: ManagerChiefEditorOption[] = [
  { id: 9, name: 'Sofia Bianchi', initials: 'SB', responsibleProjectCount: 2, assignedProjectCount: 3, openReviewCount: 4 },
  { id: 10, name: 'Elias Brooks', initials: 'EB', responsibleProjectCount: 1, assignedProjectCount: 1, openReviewCount: 2 },
]
const project: ManagerProject = {
  id: 7, name: 'Legal Portal', createdDate: '2026-11-26', status: 'ACTIVE', activities: [],
  responsibleChiefEditorId: null, responsibleChiefEditorName: null, additionalChiefEditors: [],
}

describe('ManagerEditorStaffing', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('assigns a responsible Chief Editor and supporting editors in one save', async () => {
    const onSaved = vi.fn()
    vi.mocked(projectManagerApi.setProjectEditors).mockResolvedValue({
      ...project, responsibleChiefEditorId: 9, responsibleChiefEditorName: 'Sofia Bianchi',
    })
    render(<ManagerEditorStaffing editors={editors} onSaved={onSaved} projects={[project]} />)
    fireEvent.change(screen.getByLabelText('Responsible Chief Editor'), { target: { value: '9' } })
    fireEvent.change(screen.getByLabelText('Add supporting editor to Legal Portal'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add selected supporting editor to Legal Portal' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save editorial team for Legal Portal' }))
    await waitFor(() => expect(projectManagerApi.setProjectEditors).toHaveBeenCalledWith(7, 9, [10]))
    expect(onSaved).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent('Editorial team updated.')
  })

  it('removes a supporting editor and saves the remaining team', async () => {
    const withEditors: ManagerProject = {
      ...project, responsibleChiefEditorId: 9, responsibleChiefEditorName: 'Sofia Bianchi',
      additionalChiefEditors: [{ id: 10, name: 'Elias Brooks' }],
    }
    vi.mocked(projectManagerApi.setProjectEditors).mockResolvedValue({ ...withEditors, additionalChiefEditors: [] })
    render(<ManagerEditorStaffing editors={editors} onSaved={vi.fn()} projects={[withEditors]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove Elias Brooks from Legal Portal' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save editorial team for Legal Portal' }))
    await waitFor(() => expect(projectManagerApi.setProjectEditors).toHaveBeenCalledWith(7, 9, []))
  })
})
