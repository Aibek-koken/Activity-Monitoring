import { useEffect, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { ManagerEditorStaffing } from '../components/ManagerEditorStaffing'
import { managerNavigation, useManagerProject, useManagerProjects } from '../components/ManagerNavigation'
import { PageTemplate } from '../components/PageTemplate'
import { NoDataPanel } from '../components/Presentation'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { ApiError, projectManagerApi, type ManagerChiefEditorOption } from '../lib/api'
import { projectSections } from './ManagerProjectActivitiesPage'

export function ManagerProjectTeamPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const { projects, reload: reloadProjects } = useManagerProjects()
  const { project, loading, error, reload } = useManagerProject(id)
  const { notify, flash } = useMutationFeedback()
  const [editors, setEditors] = useState<ManagerChiefEditorOption[]>([])
  const [editorError, setEditorError] = useState('')

  useEffect(() => {
    void projectManagerApi.chiefEditors()
      .then(setEditors)
      .catch((caught) => setEditorError(caught instanceof ApiError ? caught.message : 'Chief Editors could not be loaded.'))
  }, [])

  const onSaved = async () => {
    await Promise.all([reload(), reloadProjects()])
    notify({ message: `Editorial team saved · ${project?.name ?? 'Project'}`, tone: 'success' })
    flash('editorial-team', 'Updated')
  }

  return (
    <WorkspaceLayout navItems={managerNavigation(projects)} role="PROJECT_MANAGER" title="Project details">
      <PageTemplate
        backLabel="Activities"
        backTo={`/project-manager/projects/${id}`}
        breadcrumb={[
          { label: 'Projects', to: '/project-manager/projects' },
          { label: project?.name ?? 'Project', to: `/project-manager/projects/${id}` },
          { label: 'Editorial team' },
        ]}
        sectionNav={project ? projectSections(id) : undefined}
        title={project ? `${project.name} — Editorial team` : 'Editorial team'}
      >
        {loading && <section aria-busy="true" className="feature-card" role="status">Loading project…</section>}
        {!loading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <p>{error}</p>
            <button className="button button--secondary" onClick={() => void reload()} type="button"><RefreshCw size={16} /> Retry</button>
          </section>
        )}

        {!loading && project && (
          <div className="activity-section-stack" id="editorial-team">
            <section className="activity-section-card">
              <div className="section-heading-v2">
                <div>
                  <h2>Current editorial team</h2>
                  <p>The responsible Chief Editor receives final versions for checking.</p>
                </div>
              </div>
              <div className="activity-progress-grid">
                <article className="activity-progress-card">
                  <span>Responsible Chief Editor</span>
                  <strong>{project.responsibleChiefEditorName || 'Not assigned'}</strong>
                  <small>{project.responsibleChiefEditorName ? 'Receives final submissions' : 'Assign before final submission'}</small>
                </article>
                <article className="activity-progress-card">
                  <span>Supporting editors</span>
                  <strong>{project.additionalChiefEditors?.length
                    ? project.additionalChiefEditors.map((editor) => editor.name).join(', ')
                    : 'None'}</strong>
                  <small>Can also be assigned open reviews</small>
                </article>
                <article className="activity-progress-card">
                  <span>Final checks</span>
                  <strong>{project.responsibleChiefEditorName ? 'Ready for submission' : 'Blocked'}</strong>
                  <small>Translators see this status</small>
                </article>
              </div>
            </section>

            {editorError && <p className="form-alert" role="alert">{editorError}</p>}

            {editors.length === 0 && !editorError ? (
              <NoDataPanel title="No Chief Editors available">
                <p>Chief Editor accounts are provisioned outside this page.</p>
              </NoDataPanel>
            ) : (
              <section className="activity-section-card" aria-label="Edit editorial team">
                <div className="section-heading-v2">
                  <div>
                    <h2>Edit editorial team</h2>
                    <p>One responsible editor and optional supporting editors. Review transfer keeps its existing rules.</p>
                  </div>
                </div>
                <ManagerEditorStaffing editors={editors} onSaved={onSaved} projects={[project]} />
              </section>
            )}
          </div>
        )}
      </PageTemplate>
    </WorkspaceLayout>
  )
}
