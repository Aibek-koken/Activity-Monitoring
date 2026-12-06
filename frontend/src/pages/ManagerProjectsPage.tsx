import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, FolderPlus, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { FilterBar, FilterField, FilterSearch } from '../components/FilterBar'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { ApiError, projectManagerApi, type ManagerChiefEditorOption, type ManagerProject } from '../lib/api'

const statusLabel = { NO_ACTIVITIES: 'No activities', ACTIVE: 'Active', COMPLETED: 'Completed' }
const statusOptions = Object.entries(statusLabel) as [ManagerProject['status'], string][]

export function ManagerProjectsPage() {
  const { projects, loading, error, reload } = useManagerProjects()
  const { notify, flash } = useMutationFeedback()
  const [name, setName] = useState('')
  const [chiefEditors, setChiefEditors] = useState<ManagerChiefEditorOption[]>([])
  const [responsibleEditorId, setResponsibleEditorId] = useState('')
  const [editorError, setEditorError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [editorFilter, setEditorFilter] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createdProjectId, setCreatedProjectId] = useState<number | null>(null)
  useUnsavedChanges(Boolean(name.trim() || responsibleEditorId))

  useEffect(() => {
    void projectManagerApi.chiefEditors().then(setChiefEditors)
      .catch(() => setEditorError('Chief editors could not be loaded. You can still create the project and assign one in Staffing.'))
  }, [])

  useEffect(() => {
    if (createdProjectId == null || !projects.some((project) => project.id === createdProjectId)) return
    const handle = window.setTimeout(() => {
      flash(`manager-project-${createdProjectId}`, 'Created', 'complete')
      setCreatedProjectId(null)
    }, 0)
    return () => window.clearTimeout(handle)
  }, [createdProjectId, flash, projects])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!name.trim()) { setFormError('Enter a project name.'); return }
    setSaving(true)
    try {
      const project = await projectManagerApi.createProject(
        name.trim(), responsibleEditorId ? Number(responsibleEditorId) : null)
      setIsCreating(false)
      setName('')
      setResponsibleEditorId('')
      await reload()
      setCreatedProjectId(project.id)
      notify({
        message: `Project created · ${project.name}`,
        tone: 'success',
        nextAction: { label: 'Open project', to: `/project-manager/projects/${project.id}` },
      })
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Project could not be created. Try again.')
    } finally { setSaving(false) }
  }

  const sorted = [...projects].sort((a, b) => {
    const created = b.createdDate.localeCompare(a.createdDate)
    return created !== 0 ? created : b.id - a.id
  })
  const editorOptions = [...new Set(projects.map((project) => project.responsibleChiefEditorName).filter(Boolean))] as string[]
  const normalizedQuery = query.trim().toLowerCase()
  const visible = sorted.filter((project) => (
    (!normalizedQuery || project.name.toLowerCase().includes(normalizedQuery))
    && (!statusFilter || project.status === statusFilter)
    && (!editorFilter || project.responsibleChiefEditorName === editorFilter)
  ))
  const hasFilters = Boolean(query.trim() || statusFilter || editorFilter)

  const clearFilters = () => {
    setQuery('')
    setStatusFilter('')
    setEditorFilter('')
  }

  return <WorkspaceLayout role="PROJECT_MANAGER" title="Projects" navItems={managerNavigation(projects)}>
    <PageTemplate
      actions={(
        <button className="button button--primary" data-primary-action="true" onClick={() => setIsCreating(true)} type="button">
          <Plus size={17} aria-hidden="true" /> New project
        </button>
      )}
      breadcrumb={[
        { label: 'Command center', to: '/project-manager' },
        { label: 'Projects' },
      ]}
      description="Create a project, then add the activities and people who will work on it."
      title="Projects"
    >
      {isCreating && (
        <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsCreating(false) }}>
          <section aria-modal="true" aria-labelledby="new-project-title" className="notification-dialog notification-dialog--wide" role="dialog">
            <header><h2 id="new-project-title">New project</h2><button aria-label="Close new project" onClick={() => setIsCreating(false)} type="button">×</button></header>
            <form className="manager-create" onSubmit={(event) => void create(event)}>
              <div className="manager-create__heading"><FolderPlus size={22} aria-hidden="true" /><div><p>Name the project and choose the Chief Editor who will receive its final checks.</p></div></div>
              <div className="manager-create__grid">
                <label>Project name<input maxLength={180} onChange={(event) => setName(event.target.value)} placeholder="e.g. Central Asia Legal Portal" value={name} /></label>
                <label>Responsible Chief Editor<select onChange={(event) => setResponsibleEditorId(event.target.value)} value={responsibleEditorId}><option value="">Assign later in Staffing</option>{chiefEditors.map((editor) => <option key={editor.id} value={editor.id}>{editor.name} · {editor.responsibleProjectCount} responsible · {editor.openReviewCount} open reviews</option>)}</select></label>
              </div>
              <p className="manager-field-hint">The responsible Chief Editor checks submitted versions for this project. You can add supporting editors or change this person from the project’s Editorial team.</p>
              {editorError && <p className="manager-field-hint" role="status">{editorError}</p>}
              {formError && <p className="manager-form-error" role="alert">{formError}</p>}
              <button className="button button--primary" disabled={saving} type="submit"><Plus size={17} aria-hidden="true" />{saving ? 'Creating…' : 'Create project'}</button>
            </form>
          </section>
        </div>
      )}
      <section className="profile-card manager-project-list" aria-labelledby="manager-project-list-title">
        <div className="manager-list-head">
          <div><h2 id="manager-project-list-title">Your projects</h2><p>{loading ? 'Loading…' : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'} · newest first`}</p></div>
        </div>
        <FilterBar label="Filter projects">
          <FilterField className="filter-field--search" htmlFor="manager-project-filter-search" label="Search">
            <FilterSearch id="manager-project-filter-search" onChange={setQuery} placeholder="Project name" value={query} />
          </FilterField>
          <FilterField htmlFor="manager-project-filter-status" label="Status">
            <select id="manager-project-filter-status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
              <option value="">All statuses</option>
              {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </FilterField>
          <FilterField htmlFor="manager-project-filter-editor" label="Chief Editor">
            <select id="manager-project-filter-editor" onChange={(event) => setEditorFilter(event.target.value)} value={editorFilter}>
              <option value="">All Chief Editors</option>
              {editorOptions.map((editor) => <option key={editor} value={editor}>{editor}</option>)}
            </select>
          </FilterField>
          <div className="filter-field filter-field--action">
            <span>Reset</span>
            <button className="button button--secondary" disabled={!hasFilters} onClick={clearFilters} type="button">Clear filters</button>
          </div>
        </FilterBar>
        {loading ? <p>Loading projects…</p> : error ? <div role="alert"><p>{error}</p><button className="button button--secondary" onClick={() => void reload()} type="button">Retry</button></div> : visible.length === 0 ? <p className="manager-empty">{projects.length ? 'No projects match these filters.' : 'No projects yet. Create your first project above.'}</p> : <div className="manager-project-rows">{visible.map((project) => <Link className="manager-project-row" id={`manager-project-${project.id}`} key={project.id} to={`/project-manager/projects/${project.id}`}><span className="manager-project-row__icon"><FolderPlus size={19} aria-hidden="true" /></span><span><strong>{project.name}</strong><small>{project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'} · {project.responsibleChiefEditorName || 'No Chief Editor'}</small></span><span className="manager-project-row__status">{statusLabel[project.status]}</span><ArrowRight size={18} aria-hidden="true" /></Link>)}</div>}
      </section>
    </PageTemplate>
  </WorkspaceLayout>
}
