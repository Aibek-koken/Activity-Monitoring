import { useState } from 'react'
import { Search } from 'lucide-react'
import type { ManagerTranslatorOption } from '../lib/api'

interface ManagerTeamPickerProps {
  translators: ManagerTranslatorOption[]
  responsibleId: string
  assistantIds: number[]
  onResponsibleChange: (id: string) => void
  onAssistantChange: (ids: number[]) => void
}

export function ManagerTeamPicker({ translators, responsibleId, assistantIds, onResponsibleChange, onAssistantChange }: ManagerTeamPickerProps) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const visibleTranslators = normalizedQuery
    ? translators.filter((person) => person.name.toLowerCase().includes(normalizedQuery))
    : translators
  const selectedResponsible = translators.find((person) => String(person.id) === responsibleId)
  const responsibleChoices = selectedResponsible && !visibleTranslators.some((person) => person.id === selectedResponsible.id)
    ? [selectedResponsible, ...visibleTranslators]
    : visibleTranslators
  const assistantChoices = visibleTranslators.filter((person) => String(person.id) !== responsibleId)

  const chooseResponsible = (id: string) => {
    onResponsibleChange(id)
    onAssistantChange(assistantIds.filter((assistantId) => String(assistantId) !== id))
  }

  const toggleAssistant = (id: number) => {
    onAssistantChange(assistantIds.includes(id) ? assistantIds.filter((value) => value !== id) : [...assistantIds, id])
  }

  return <section className="manager-team-picker" aria-label="Activity team">
    <div className="manager-team-picker__heading"><h3>Translation team</h3><p>Choose one responsible translator. Add supporting translators if they will work on the same activity.</p></div>
    <label className="manager-team-picker__search">Find a translator
      <span className="filter-search">
        <Search aria-hidden="true" size={17} />
        <input onChange={(event) => setQuery(event.target.value)} placeholder="Search by name" type="search" value={query} />
      </span>
    </label>
    <label>Responsible translator
      <select onChange={(event) => chooseResponsible(event.target.value)} value={responsibleId}>
        <option value="">No one yet — save as draft</option>
        {responsibleChoices.map((person) => <option disabled={person.activeResponsibleCount >= 5} key={person.id} value={person.id}>{person.name} · {person.activeResponsibleCount}/5 responsible</option>)}
      </select>
    </label>
    {normalizedQuery && visibleTranslators.length === 0 && <p className="manager-field-hint" role="status">No translators match “{query.trim()}”.</p>}
    <details className="manager-team-picker__assistants">
      <summary>Supporting translators <span>{assistantIds.length} selected</span></summary>
      {!responsibleId ? <p>Choose a responsible translator first.</p> : assistantChoices.length === 0 ? <p>{normalizedQuery ? 'No available translators match this search.' : 'No other active translators are available.'}</p> : <div className="manager-team-picker__choices">
        {assistantChoices.map((person) => <label key={person.id}>
          <input checked={assistantIds.includes(person.id)} disabled={person.activeAssistantCount >= 10 && !assistantIds.includes(person.id)} onChange={() => toggleAssistant(person.id)} type="checkbox" />
          <span><strong>{person.name}</strong><small>{person.activeAssistantCount}/10 assisting activities</small></span>
        </label>)}
      </div>}
    </details>
  </section>
}
