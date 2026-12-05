import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, FolderPlus, Plus, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { ApiError, projectManagerApi, type ManagerChiefEditorOption } from '../lib/api'

const statusLabel = { NO_ACTIVITIES: 'No activities', ACTIVE: 'Active', COMPLETED: 'Completed' }

export function ManagerProjectsPage() {
  const navigate = useNavigate()
  const { projects, loading, error, reload } = useManagerProjects()
  const [name, setName] = useState('')
  const [chiefEditors, setChiefEditors] = useState<ManagerChiefEditorOption[]>([])
  const [responsibleEditorId, setResponsibleEditorId] = useState('')
  const [editorError, setEditorError] = useState('')
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    void projectManagerApi.chiefEditors().then(setChiefEditors)
      .catch(() => setEditorError('Chief editors could not be loaded. You can still create the project and assign one in Staffing.'))
  }, [])

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!name.trim()) { setFormError('Enter a project name.'); return }
    setSaving(true)
    try {
      const project = await projectManagerApi.createProject(
        name.trim(), responsibleEditorId ? Number(responsibleEditorId) : null)
      setIsCreating(false)
      navigate(`/project-manager/projects/${project.id}`, { state: { createdProjectName: project.name } })
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Project could not be created. Try again.')
    } finally { setSaving(false) }
  }

  const visible = projects.filter((project) => project.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <WorkspaceLayout role="PROJECT_MANAGER" title="Projects" navItems={managerNavigation(projects)}>
    <PageTemplate
      actions={(
        <button className="button button--primary" data-primary-action="true" onClick={() => setIsCreating(true)} type="button">
          <Plus size={17} aria-hidden="true" /> New project
        </button>
      )}
      backLabel="Command center"
      backTo="/project-manager"
      breadcrumb={[
        { label: 'Command center', to: '/project-manager' },
        { label: 'Projects' },
      ]}
      description="Create a project, then add the activities and people who will work on it."
      title="Projects"
    >
      {isCreating && (
        <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsCreating(false) }}>
          <section aria-modal="true" aria-labelledby="new-project-title" className="notification-dialog" role="dialog">
            <header><h2 id="new-project-title">New project</h2><button aria-label="Close new project" onClick={() => setIsCreating(false)} type="button">×</button></header>
      <form className="manager-create" onSubmit={(event) => void create(event)}>
        <div className="manager-create__heading"><FolderPlus size={22} aria-hidden="true" /><div><p>Name the project and choose the Chief Editor who will receive its final checks.</p></div></div>
        <div className="manager-create__grid">
          <label>Project name<input maxLength={180} onChange={(event) => setName(event.target.value)} placeholder="e.g. Central Asia Legal Portal" value={name} /></label>
          <label>Responsible Chief Editor<select onChange={(event) => setResponsibleEditorId(event.target.value)} value={responsibleEditorId}><option value="">Assign later in Staffing</option>{chiefEditors.map((editor) => <option key={editor.id} value={editor.id}>{editor.name} · {editor.responsibleProjectCount} responsible · {editor.openReviewCount} open reviews</option>)}</select></label>
        </div>
        <p className="manager-field-hint">The responsible Chief Editor checks submitted versions for this project. You can add supporting editors or change this person from the project’s Editorial team page.</p>
        {editorError && <p className="manager-field-hint" role="status">{editorError}</p>}
        {formError && <p className="manager-form-error" role="alert">{formError}</p>}
        <button className="button button--primary" disabled={saving} type="submit"><Plus size={17} aria-hidden="true" />{saving ? 'Creating…' : 'Create project'}</button>
      </form>
          </section>
        </div>
      )}
      <section className="profile-card manager-project-list" aria-labelledby="manager-project-list-title">
        <div className="manager-list-head"><div><h2 id="manager-project-list-title">Your projects</h2><p>{loading ? 'Loading…' : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}</p></div><label>Search projects<span className="filter-search"><Search aria-hidden="true" size={17} /><input id="manager-project-search" onChange={(event) => setQuery(event.target.value)} placeholder="Project name" type="search" value={query} /></span></label></div>
        {loading ? <p>Loading projects…</p> : error ? <div role="alert"><p>{error}</p><button className="button button--secondary" onClick={() => void reload()} type="button">Retry</button></div> : visible.length === 0 ? <p className="manager-empty">{projects.length ? 'No projects match this search.' : 'No projects yet. Create your first project above.'}</p> : <div className="manager-project-rows">{visible.map((project) => <Link className="manager-project-row" key={project.id} to={`/project-manager/projects/${project.id}`}><span className="manager-project-row__icon"><FolderPlus size={19} aria-hidden="true" /></span><span><strong>{project.name}</strong><small>{project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'} · {project.responsibleChiefEditorName || 'No Chief Editor'}</small></span><span className="manager-project-row__status">{statusLabel[project.status]}</span><ArrowRight size={18} aria-hidden="true" /></Link>)}</div>}
      </section>
    </PageTemplate>
  </WorkspaceLayout>
}
