import type { ManagerTranslatorOption } from '../lib/api'

interface ManagerTeamPickerProps {
  translators: ManagerTranslatorOption[]
  responsibleId: string
  assistantIds: number[]
  onResponsibleChange: (id: string) => void
  onAssistantChange: (ids: number[]) => void
}

export function ManagerTeamPicker({ translators, responsibleId, assistantIds, onResponsibleChange, onAssistantChange }: ManagerTeamPickerProps) {
  const chooseResponsible = (id: string) => {
    onResponsibleChange(id)
    onAssistantChange(assistantIds.filter((assistantId) => String(assistantId) !== id))
  }

  const toggleAssistant = (id: number) => {
    onAssistantChange(assistantIds.includes(id) ? assistantIds.filter((value) => value !== id) : [...assistantIds, id])
  }

  return <section className="manager-team-picker" aria-label="Activity team">
    <div className="manager-team-picker__heading"><h3>Translation team</h3><p>Choose one responsible translator. Add supporting translators if they will work on the same activity.</p></div>
    <label>Responsible translator
      <select onChange={(event) => chooseResponsible(event.target.value)} value={responsibleId}>
        <option value="">No one yet — save as draft</option>
        {translators.map((person) => <option disabled={person.activeResponsibleCount >= 5} key={person.id} value={person.id}>{person.name} · {person.activeResponsibleCount}/5 responsible</option>)}
      </select>
    </label>
    <details className="manager-team-picker__assistants">
      <summary>Supporting translators <span>{assistantIds.length} selected</span></summary>
      {!responsibleId ? <p>Choose a responsible translator first.</p> : translators.filter((person) => String(person.id) !== responsibleId).length === 0 ? <p>No other active translators are available.</p> : <div className="manager-team-picker__choices">
        {translators.filter((person) => String(person.id) !== responsibleId).map((person) => <label key={person.id}>
          <input checked={assistantIds.includes(person.id)} disabled={person.activeAssistantCount >= 10 && !assistantIds.includes(person.id)} onChange={() => toggleAssistant(person.id)} type="checkbox" />
          <span><strong>{person.name}</strong><small>{person.activeAssistantCount}/10 assisting activities</small></span>
        </label>)}
      </div>}
    </details>
  </section>
}
