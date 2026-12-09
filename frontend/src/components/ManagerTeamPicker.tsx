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
  const [responsibleQuery, setResponsibleQuery] = useState('')
  const [assistantQuery, setAssistantQuery] = useState('')
  const matches = (person: ManagerTranslatorOption, query: string) => person.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  const responsibleChoices = translators.filter((person) => String(person.id) === responsibleId || matches(person, responsibleQuery))
  const assistantChoices = translators.filter((person) => String(person.id) !== responsibleId && (assistantIds.includes(person.id) || matches(person, assistantQuery)))

  const chooseResponsible = (id: string) => {
    onResponsibleChange(id)
    onAssistantChange(assistantIds.filter((assistantId) => String(assistantId) !== id))
  }

  const toggleAssistant = (id: number) => {
    onAssistantChange(assistantIds.includes(id) ? assistantIds.filter((value) => value !== id) : [...assistantIds, id])
  }

  return <section className="manager-team-picker" aria-label="Activity team">
    <div className="manager-team-picker__heading"><h3>Translation team</h3><p>Choose one responsible translator. Add supporting translators if they will work on the same activity.</p></div>
    <div className="manager-team-picker__columns">
      <fieldset className="manager-team-picker__group">
        <legend>Responsible translator</legend>
        <label className="manager-team-picker__search" htmlFor="responsible-search">Search responsible translators</label>
        <span className="filter-search"><Search aria-hidden="true" size={17} /><input id="responsible-search" onChange={(event) => setResponsibleQuery(event.target.value)} placeholder="Search by name" type="search" value={responsibleQuery} /></span>
        <div className="manager-team-picker__choices" role="radiogroup" aria-label="Responsible translator">
          <label><input checked={!responsibleId} name="responsible-translator" onChange={() => chooseResponsible('')} type="radio" /><span><strong>No one yet</strong><small>Save as draft</small></span></label>
          {responsibleChoices.map((person) => <label key={person.id}>
            <input checked={responsibleId === String(person.id)} disabled={person.activeResponsibleCount >= 5 && responsibleId !== String(person.id)} name="responsible-translator" onChange={() => chooseResponsible(String(person.id))} type="radio" />
            <span><strong>{person.name}</strong><small>{person.activeResponsibleCount}/5 responsible activities</small></span>
          </label>)}
        </div>
        {responsibleQuery.trim() && !translators.some((person) => matches(person, responsibleQuery)) && <p className="manager-field-hint" role="status">No translators match “{responsibleQuery.trim()}”.</p>}
      </fieldset>
      <fieldset className="manager-team-picker__group">
        <legend>Supporting translators <span>{assistantIds.length} selected</span></legend>
        <label className="manager-team-picker__search" htmlFor="assistant-search">Search supporting translators</label>
        <span className="filter-search"><Search aria-hidden="true" size={17} /><input disabled={!responsibleId} id="assistant-search" onChange={(event) => setAssistantQuery(event.target.value)} placeholder="Search by name" type="search" value={assistantQuery} /></span>
        {!responsibleId ? <p className="manager-team-picker__empty">Choose a responsible translator first.</p> : assistantChoices.length === 0 ? <p className="manager-team-picker__empty" role="status">{assistantQuery.trim() ? 'No translators match this search.' : 'No other active translators are available.'}</p> : <div className="manager-team-picker__choices">
          {assistantChoices.map((person) => <label key={person.id}>
            <input checked={assistantIds.includes(person.id)} disabled={person.activeAssistantCount >= 10 && !assistantIds.includes(person.id)} onChange={() => toggleAssistant(person.id)} type="checkbox" />
            <span><strong>{person.name}</strong><small>{person.activeAssistantCount}/10 assisting activities</small></span>
          </label>)}
        </div>}
      </fieldset>
    </div>
  </section>
}
