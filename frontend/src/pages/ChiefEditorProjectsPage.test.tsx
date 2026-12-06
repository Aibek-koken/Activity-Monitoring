import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChiefEditorProjectsPage } from './ChiefEditorProjectsPage'
import { chiefEditorApi } from '../lib/api'

vi.mock('../components/WorkspaceLayout', () => ({ WorkspaceLayout: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  chiefEditorApi: { projects: vi.fn(), workload: vi.fn(), reviews: vi.fn() },
}))

const projects = [
  {
    id: 1,
    projectName: 'Legal Portal',
    responsible: true,
    createdDate: '2026-01-01',
    responsibleEditorName: 'Elias Brooks',
    additionalEditorNames: ['Sofia Bianchi'],
  },
  {
    id: 2,
    projectName: 'Retail Launch',
    responsible: false,
    createdDate: '2026-01-02',
    responsibleEditorName: null,
    additionalEditorNames: [],
  },
]
const workload = {
  openCount: 0,
  knownExpectedHours: 0,
  missingEstimateCount: 0,
  availableWeeklyHours: 10,
  remainingHours: 10,
  queueExceedsWeek: false,
  completeForecast: true,
}

beforeEach(() => {
  vi.mocked(chiefEditorApi.projects).mockResolvedValue({ projects })
  vi.mocked(chiefEditorApi.workload).mockResolvedValue(workload)
  vi.mocked(chiefEditorApi.reviews).mockResolvedValue({ page: 0, size: 100, reviews: [], totalElements: 0, totalPages: 0 })
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

describe('ChiefEditorProjectsPage', () => {
  it('shows responsible editor names prominently and filters by editor and coverage', async () => {
    render(<MemoryRouter><ChiefEditorProjectsPage /></MemoryRouter>)

    expect(await screen.findByText('Legal Portal')).toBeInTheDocument()
    expect(screen.getAllByText('Elias Brooks').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Sofia Bianchi').length).toBeGreaterThan(0)
    expect(screen.getByText('Not assigned')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Chief Editor'), { target: { value: 'Sofia Bianchi' } })
    expect(screen.getByText('Legal Portal')).toBeInTheDocument()
    expect(screen.queryByText('Retail Launch')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Chief Editor'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Coverage'), { target: { value: 'missing' } })
    expect(screen.queryByText('Legal Portal')).not.toBeInTheDocument()
    expect(screen.getByText('Retail Launch')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Coverage'), { target: { value: 'covered' } })
    fireEvent.change(screen.getByPlaceholderText('Project or editor name'), { target: { value: 'elias' } })
    await waitFor(() => expect(screen.getByText('Legal Portal')).toBeInTheDocument())
    expect(screen.queryByText('Retail Launch')).not.toBeInTheDocument()
  })
})
