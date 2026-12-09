import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ManagerTeamPicker } from './ManagerTeamPicker'

const translators = [
  { id: 1, name: 'Maya Chen', initials: 'MC', activeResponsibleCount: 2, activeAssistantCount: 1 },
  { id: 2, name: 'Ravi Anand', initials: 'RA', activeResponsibleCount: 1, activeAssistantCount: 2 },
  { id: 3, name: 'Nina Petrova', initials: 'NP', activeResponsibleCount: 0, activeAssistantCount: 0 },
]

describe('ManagerTeamPicker', () => {
  it('keeps selected people visible across independent searches and excludes the responsible person from assistants', () => {
    const onResponsibleChange = vi.fn()
    const onAssistantChange = vi.fn()
    const { rerender } = render(<ManagerTeamPicker translators={translators} responsibleId="1" assistantIds={[2]} onResponsibleChange={onResponsibleChange} onAssistantChange={onAssistantChange} />)
    fireEvent.change(screen.getByLabelText('Search responsible translators'), { target: { value: 'Nina' } })
    fireEvent.change(screen.getByLabelText('Search supporting translators'), { target: { value: 'Nina' } })
    expect(screen.getByRole('radio', { name: /Maya Chen/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Ravi Anand/ })).toBeChecked()
    expect(screen.queryByRole('checkbox', { name: /Maya Chen/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Nina Petrova/ }))
    expect(onResponsibleChange).toHaveBeenCalledWith('3')
    rerender(<ManagerTeamPicker translators={translators} responsibleId="3" assistantIds={[2]} onResponsibleChange={onResponsibleChange} onAssistantChange={onAssistantChange} />)
    expect(screen.queryByRole('checkbox', { name: /Nina Petrova/ })).not.toBeInTheDocument()
  })
})
