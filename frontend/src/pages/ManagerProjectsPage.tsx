import { useState, type FormEvent } from 'react'
import { ArrowRight, FolderPlus, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { managerNavigation, useManagerProjects } from '../components/ManagerNavigation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { ApiError, projectManagerApi } from '../lib/api'

const statusLabel = { NO_ACTIVITIES: 'No activities', ACTIVE: 'Active', COMPLETED: 'Completed' }

export function ManagerProjectsPage() {
  const navigate = useNavigate()
  const { projects, loading, error, reload } = useManagerProjects()
  const [name, setName] = useState('')
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const create = async (event: FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!name.trim()) { setFormError('Enter a project name.'); return }
    setSaving(true)
    try {
      const project = await projectManagerApi.createProject(name.trim())
      navigate(`/project-manager/projects/${project.id}`)
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Project could not be created. Try again.')
    } finally { setSaving(false) }
  }

  const visible = projects.filter((project) => project.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <WorkspaceLayout role="PROJECT_MANAGER" title="Projects" navItems={managerNavigation(projects)}>
    <div className="workspace-content manager-projects-page">
      <section className="workspace-hero"><div><h1>Projects</h1><p>Create a project, then add the activities and people who will work on it.</p></div></section>
      <form className="profile-card manager-create" onSubmit={(event) => void create(event)}>
        <div className="manager-create__heading"><FolderPlus size={22} aria-hidden="true" /><div><h2>New project</h2><p>Give the project a name your team will recognise.</p></div></div>
        <div className="manager-create__fields"><label>Project name<input maxLength={180} onChange={(event) => setName(event.target.value)} placeholder="e.g. Central Asia Legal Portal" value={name} /></label><button className="button button--primary" disabled={saving} type="submit"><Plus size={17} aria-hidden="true" />{saving ? 'Creating…' : 'Create project'}</button></div>
        {formError && <p className="manager-form-error" role="alert">{formError}</p>}
      </form>
      <section className="profile-card manager-project-list" aria-labelledby="manager-project-list-title">
        <div className="manager-list-head"><div><h2 id="manager-project-list-title">Your projects</h2><p>{loading ? 'Loading…' : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}</p></div><label>Search projects<input onChange={(event) => setQuery(event.target.value)} placeholder="Project name" type="search" value={query} /></label></div>
        {loading ? <p>Loading projects…</p> : error ? <div role="alert"><p>{error}</p><button className="button button--secondary" onClick={() => void reload()} type="button">Retry</button></div> : visible.length === 0 ? <p className="manager-empty">{projects.length ? 'No projects match this search.' : 'No projects yet. Create your first project above.'}</p> : <div className="manager-project-rows">{visible.map((project) => <Link className="manager-project-row" key={project.id} to={`/project-manager/projects/${project.id}`}><span className="manager-project-row__icon"><FolderPlus size={19} aria-hidden="true" /></span><span><strong>{project.name}</strong><small>{project.activities.length} {project.activities.length === 1 ? 'activity' : 'activities'}</small></span><span className="manager-project-row__status">{statusLabel[project.status]}</span><ArrowRight size={18} aria-hidden="true" /></Link>)}</div>}
      </section>
    </div>
  </WorkspaceLayout>
}
