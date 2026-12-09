import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectTeamDialog } from './ProjectTeamDialog'
import { projectManagerApi, type ManagerActivity, type ManagerChiefEditorOption, type ManagerProject, type ManagerTranslatorOption } from '../lib/api'

vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  projectManagerApi: {
    chiefEditors: vi.fn(),
    translators: vi.fn(),
    activity: vi.fn(),
    addAssistant: vi.fn(),
    removeAssistant: vi.fn(),
    replaceTranslator: vi.fn(),
    setProjectEditors: vi.fn(),
  },
}))

const project: ManagerProject = {
  id: 7,
  name: 'Legal Portal',
  createdDate: '2026-11-26',
  status: 'ACTIVE',
  activities: [],
  responsibleChiefEditorId: 9,
  responsibleChiefEditorName: 'Sofia Bianchi',
  additionalChiefEditors: [],
}
const activity: ManagerActivity = {
  id: 11,
  number: 'EL-001',
  name: 'Privacy policy',
  status: 'IN_PROGRESS',
  createdDate: '2026-11-26',
  startDate: '2026-11-26',
  dueDate: '2026-12-10',
  volumeUnit: 'PAGES',
  volumeUnitLabel: 'pages',
  responsibleTranslatorId: 4,
  responsibleTranslatorName: 'Maya Chen',
  assistantTranslators: [{ id: 5, name: 'Ravi Anand' }],
}
const translators: ManagerTranslatorOption[] = [
  { id: 4, name: 'Maya Chen', initials: 'MC', activeResponsibleCount: 2, activeAssistantCount: 1 },
  { id: 5, name: 'Ravi Anand', initials: 'RA', activeResponsibleCount: 1, activeAssistantCount: 1 },
  { id: 6, name: 'Nina Petrova', initials: 'NP', activeResponsibleCount: 0, activeAssistantCount: 0 },
]
const editors: ManagerChiefEditorOption[] = [
  { id: 9, name: 'Sofia Bianchi', initials: 'SB', responsibleProjectCount: 1, assignedProjectCount: 1, openReviewCount: 2 },
]

beforeEach(() => {
  vi.mocked(projectManagerApi.chiefEditors).mockResolvedValue(editors)
  vi.mocked(projectManagerApi.translators).mockResolvedValue(translators)
  vi.mocked(projectManagerApi.activity).mockResolvedValue({
    ...activity,
    assistantTranslators: [...activity.assistantTranslators, { id: 6, name: 'Nina Petrova' }],
  })
  vi.mocked(projectManagerApi.addAssistant).mockResolvedValue(activity)
  vi.mocked(projectManagerApi.removeAssistant).mockResolvedValue({ ...activity, assistantTranslators: [] })
  vi.mocked(projectManagerApi.replaceTranslator).mockResolvedValue(undefined)
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('ProjectTeamDialog', () => {
  it('manages the editorial team and translation team over the current page', async () => {
    render(<ProjectTeamDialog activity={activity} onClose={() => {}} project={project} />)

    expect(await screen.findByRole('heading', { name: 'Project team' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Editorial team' })).toBeInTheDocument()
    expect(screen.getByText('Maya Chen')).toBeInTheDocument()
    expect(screen.getByText('Ravi Anand')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Add supporting translator'), { target: { value: '6' } })
    fireEvent.click(screen.getByRole('button', { name: /Add assistant/ }))
    await waitFor(() => expect(projectManagerApi.addAssistant).toHaveBeenCalledWith(7, 11, 6))
    expect(await screen.findByText(/Supporting translator added/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Replace responsible translator'), { target: { value: '6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Replace responsible translator' }))
    expect(screen.getByText(/Replace Maya Chen with Nina Petrova/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm replacement' }))
    await waitFor(() => expect(projectManagerApi.replaceTranslator).toHaveBeenCalledWith(11, 6))
  })
})
