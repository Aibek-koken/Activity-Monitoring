import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StaffingUsersPanel } from './StaffingUsersPanel'
import { projectManagerApi, type ManagedUser } from '../lib/api'

vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  projectManagerApi: {
    users: vi.fn(),
    updateUser: vi.fn(),
    deactivateUser: vi.fn(),
    createUser: vi.fn(),
    addAssistant: vi.fn(),
    assignInitialTeam: vi.fn(),
    replaceTranslator: vi.fn(),
    setProjectEditors: vi.fn(),
  },
}))

const translator: ManagedUser = {
  id: 1,
  fullName: 'Maya Chen',
  email: 'maya@example.test',
  initials: 'MC',
  role: 'TRANSLATOR',
  active: true,
  assignmentCount: 3,
  responsibleCount: 1,
}
const editor: ManagedUser = {
  id: 2,
  fullName: 'Sofia Bianchi',
  email: 'sofia@example.test',
  initials: 'SB',
  role: 'CHIEF_EDITOR',
  active: false,
  assignmentCount: 2,
  responsibleCount: 1,
}

beforeEach(() => {
  vi.mocked(projectManagerApi.users).mockResolvedValue({ users: [translator, editor] })
  vi.mocked(projectManagerApi.updateUser).mockResolvedValue({ ...translator, fullName: 'Maya Chen Updated' })
  vi.mocked(projectManagerApi.deactivateUser).mockResolvedValue(undefined)
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('StaffingUsersPanel', () => {
  it('filters the people directory by role, status, and search', async () => {
    render(<StaffingUsersPanel onChanged={() => {}} projects={[]} />)
    expect(await screen.findByText('Maya Chen')).toBeInTheDocument()
    expect(screen.getByText('Sofia Bianchi')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'CHIEF_EDITOR' } })
    expect(screen.queryByText('Maya Chen')).not.toBeInTheDocument()
    expect(screen.getByText('Sofia Bianchi')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Role'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'inactive' } })
    expect(screen.queryByText('Maya Chen')).not.toBeInTheDocument()
    expect(screen.getByText('Sofia Bianchi')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } })
    fireEvent.change(screen.getByPlaceholderText('Name or email'), { target: { value: 'maya' } })
    expect(screen.getByText('Maya Chen')).toBeInTheDocument()
    expect(screen.queryByText('Sofia Bianchi')).not.toBeInTheDocument()
  })

  it('edits a user and deactivates an account with confirmation', async () => {
    render(<StaffingUsersPanel onChanged={() => {}} projects={[]} />)
    await screen.findByText('Maya Chen')

    const row = screen.getByText('Maya Chen').closest('.staffing-users-row') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Maya Chen Updated' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(projectManagerApi.updateUser).toHaveBeenCalledWith(1, {
      fullName: 'Maya Chen Updated',
      email: 'maya@example.test',
      active: true,
    }))

    const updatedRow = screen.getByText('Maya Chen').closest('.staffing-users-row') as HTMLElement
    fireEvent.click(within(updatedRow).getByRole('button', { name: 'Deactivate' }))
    expect(screen.getByRole('heading', { name: 'Deactivate account?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate account' }))
    await waitFor(() => expect(projectManagerApi.deactivateUser).toHaveBeenCalledWith(1))
  })
})
