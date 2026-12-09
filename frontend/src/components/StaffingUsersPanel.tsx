import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, Pencil, RefreshCw, Search, UserPlus, UserRoundX } from 'lucide-react'
import { useMutationFeedback } from './Feedback'
import { ApiError, projectManagerApi, type CreateUserPayload, type ManagedUser, type ManagerProject } from '../lib/api'

interface StaffingUsersPanelProps {
  projects: ManagerProject[]
  onChanged: () => void | Promise<void>
}

type RoleFilter = '' | 'TRANSLATOR' | 'CHIEF_EDITOR'
type StatusFilter = '' | 'active' | 'inactive'
type UserFormMode = 'create' | 'edit'

interface UserFormState {
  mode: UserFormMode
  userId: number | null
  fullName: string
  email: string
  password: string
  role: 'TRANSLATOR' | 'CHIEF_EDITOR'
  assignmentId: string
  assignmentRole: 'RESPONSIBLE' | 'ASSISTING'
  active: boolean
}

const emptyForm: UserFormState = {
  mode: 'create',
  userId: null,
  fullName: '',
  email: '',
  password: '',
  role: 'TRANSLATOR',
  assignmentId: '',
  assignmentRole: 'ASSISTING',
  active: true,
}

function roleLabel(role: ManagedUser['role']) {
  return role === 'TRANSLATOR' ? 'Translator' : 'Chief Editor'
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your session expired. Sign in again.'
    if (error.status === 403) return 'Your security token expired. Refresh and try again.'
    return error.message
  }
  return 'The request could not be completed. Check the connection and retry.'
}

export function StaffingUsersPanel({ projects, onChanged }: StaffingUsersPanelProps) {
  const { notify, flash } = useMutationFeedback()
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('')
  const [form, setForm] = useState<UserFormState | null>(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deactivateTarget, setDeactivateTarget] = useState<ManagedUser | null>(null)
  const [changedUser, setChangedUser] = useState<{ id: number; badge: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await projectManagerApi.users()
      setUsers(result.users)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!changedUser || loading || !users.some((user) => user.id === changedUser.id)) return
    const row = document.getElementById(`staffing-user-${changedUser.id}`)
    if (!row) return
    flash(row.id, changedUser.badge)
    row.scrollIntoView?.({ block: 'nearest' })
    setChangedUser(null)
  }, [changedUser, flash, loading, users])

  const markChanged = (id: number, badge: string) => {
    setQuery('')
    setRoleFilter('')
    setStatusFilter('')
    setChangedUser({ id, badge })
  }

  const activityOptions = useMemo(() => projects.flatMap((project) => project.activities.map((activity) => ({
    ...activity,
    projectId: project.id,
    projectName: project.name,
  }))), [projects])

  const normalizedQuery = query.trim().toLowerCase()
  const visible = users.filter((user) => (
    (!normalizedQuery || `${user.fullName} ${user.email}`.toLowerCase().includes(normalizedQuery))
    && (!roleFilter || user.role === roleFilter)
    && (!statusFilter || (statusFilter === 'active' ? user.active : !user.active))
  ))
  const activeCount = users.filter((user) => user.active).length
  const translators = users.filter((user) => user.role === 'TRANSLATOR').length
  const editors = users.filter((user) => user.role === 'CHIEF_EDITOR').length

  const openCreate = () => {
    setForm({ ...emptyForm })
    setFormError('')
  }

  const openEdit = (user: ManagedUser) => {
    setForm({
      mode: 'edit',
      userId: user.id,
      fullName: user.fullName,
      email: user.email,
      password: '',
      role: user.role,
      assignmentId: '',
      assignmentRole: 'ASSISTING',
      active: user.active,
    })
    setFormError('')
  }

  const assignCreatedUser = async (createdId: number, state: UserFormState) => {
    if (!state.assignmentId) return ''
    if (state.role === 'TRANSLATOR') {
      const activity = activityOptions.find((item) => String(item.id) === state.assignmentId)
      if (!activity) throw new Error('Activity not found')
      if (state.assignmentRole === 'ASSISTING') {
        await projectManagerApi.addAssistant(activity.projectId, activity.id, createdId)
        return ` · supporting on ${activity.number}`
      }
      if (activity.status === 'DRAFT' && !activity.responsibleTranslatorId) {
        await projectManagerApi.assignInitialTeam(activity.projectId, activity.id, createdId, [])
      } else {
        await projectManagerApi.replaceTranslator(activity.id, createdId)
      }
      return ` · responsible for ${activity.number}`
    }
    const project = projects.find((item) => String(item.id) === state.assignmentId)
    if (!project) throw new Error('Project not found')
    if (state.assignmentRole === 'RESPONSIBLE') {
      await projectManagerApi.setProjectEditors(project.id, createdId,
        (project.additionalChiefEditors ?? []).map((editor) => editor.id))
    } else {
      await projectManagerApi.setProjectEditors(project.id, project.responsibleChiefEditorId,
        [...(project.additionalChiefEditors ?? []).map((editor) => editor.id), createdId])
    }
    return ` · assigned to ${project.name}`
  }

  const submitForm = async (event: FormEvent) => {
    event.preventDefault()
    if (!form) return
    setFormError('')
    if (!form.fullName.trim() || !form.email.trim()) {
      setFormError('Enter a full name and email.')
      return
    }
    if (form.mode === 'create' && form.password.length < 8) {
      setFormError('Use an initial password of at least 8 characters.')
      return
    }
    if (form.mode === 'edit' && form.password && form.password.length < 8) {
      setFormError('A new password must be at least 8 characters, or leave it empty.')
      return
    }

    setSaving(true)
    if (form.mode === 'create') {
      let created
      try {
        const payload: CreateUserPayload = {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
        }
        created = await projectManagerApi.createUser(payload)
      } catch (caught) {
        setFormError(errorMessage(caught))
        setSaving(false)
        return
      }
      let assignmentNote = ''
      try {
        assignmentNote = await assignCreatedUser(created.id, form)
      } catch (caught) {
        notify({
          message: `${created.fullName} was created, but the assignment failed. ${errorMessage(caught)} Use the project team dialog to assign them.`,
          tone: 'error',
        })
        setForm(null)
        setSaving(false)
        markChanged(created.id, 'Created')
        await Promise.all([load(), onChanged()])
        return
      }
      notify({ message: `User created · ${created.fullName} · ${roleLabel(created.role)}${assignmentNote}`, tone: 'success' })
      markChanged(created.id, 'Created')
    } else {
      try {
        await projectManagerApi.updateUser(form.userId!, {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          ...(form.password ? { password: form.password } : {}),
          active: form.active,
        })
        notify({ message: `User updated · ${form.fullName.trim()}`, tone: 'success' })
        markChanged(form.userId!, 'Updated')
      } catch (caught) {
        setFormError(errorMessage(caught))
        setSaving(false)
        return
      }
    }

    setForm(null)
    setSaving(false)
    await Promise.all([load(), onChanged()])
  }

  const deactivate = async () => {
    if (!deactivateTarget) return
    setSaving(true)
    try {
      await projectManagerApi.deactivateUser(deactivateTarget.id)
      notify({ message: `User deactivated · ${deactivateTarget.fullName}`, tone: 'success' })
      markChanged(deactivateTarget.id, 'Deactivated')
      setDeactivateTarget(null)
      await Promise.all([load(), onChanged()])
    } catch (caught) {
      setError(errorMessage(caught))
      setDeactivateTarget(null)
    } finally {
      setSaving(false)
    }
  }

  const reactivate = async (user: ManagedUser) => {
    setSaving(true)
    try {
      await projectManagerApi.updateUser(user.id, {
        fullName: user.fullName,
        email: user.email,
        active: true,
      })
      notify({ message: `User reactivated · ${user.fullName}`, tone: 'success' })
      markChanged(user.id, 'Reactivated')
      await Promise.all([load(), onChanged()])
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="profile-card staffing-users" aria-labelledby="staffing-users-title">
      <div className="staffing-section-head">
        <div>
          <h2 id="staffing-users-title">People and accounts</h2>
          <p>{users.length} accounts · {activeCount} active · {translators} translators · {editors} Chief Editors</p>
        </div>
        <button className="button button--primary" onClick={openCreate} type="button">
          <UserPlus size={17} aria-hidden="true" /> Create user
        </button>
      </div>

      <div className="staffing-users-toolbar">
        <label className="staffing-users-search">
          <span>Search</span>
          <span className="filter-search">
            <Search aria-hidden="true" size={17} />
            <input onChange={(event) => setQuery(event.target.value)} placeholder="Name or email" type="search" value={query} />
          </span>
        </label>
        <label>
          <span>Role</span>
          <select onChange={(event) => setRoleFilter(event.target.value as RoleFilter)} value={roleFilter}>
            <option value="">All roles</option>
            <option value="TRANSLATOR">Translator</option>
            <option value="CHIEF_EDITOR">Chief Editor</option>
          </select>
        </label>
        <label>
          <span>Status</span>
          <select onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} value={statusFilter}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <button className="button button--secondary" onClick={() => { setQuery(''); setRoleFilter(''); setStatusFilter('') }} type="button">Clear filters</button>
      </div>

      {error && (
        <div className="inline-error" role="alert">
          <AlertCircle aria-hidden="true" size={18} />
          <p>{error}</p>
          <button className="button button--secondary" onClick={() => void load()} type="button"><RefreshCw size={16} /> Retry</button>
        </div>
      )}
      {loading && <p role="status">Loading user accounts…</p>}
      {!loading && !error && visible.length === 0 && (
        <p className="manager-empty">{users.length ? 'No account matches these filters.' : 'No Translator or Chief Editor accounts yet.'}</p>
      )}
      {!loading && !error && visible.length > 0 && (
        <div className="staffing-users-table" role="table" aria-label="User accounts">
          <div className="staffing-users-table__head" role="row">
            <span role="columnheader">Person</span>
            <span role="columnheader">Role</span>
            <span role="columnheader">Account</span>
            <span role="columnheader">Assignments</span>
            <span role="columnheader">Actions</span>
          </div>
          {visible.map((user) => (
            <div className={`staffing-users-row${user.active ? '' : ' is-inactive'}`} id={`staffing-user-${user.id}`} key={user.id} role="row">
              <span className="staffing-users-person" role="cell">
                <span aria-hidden="true" className="user-chip__avatar">{user.initials}</span>
                <span><strong>{user.fullName}</strong><small>{user.email}</small></span>
              </span>
              <span role="cell"><span className={`staffing-role staffing-role--${user.role.toLowerCase()}`}>{roleLabel(user.role)}</span></span>
              <span role="cell"><span className={`availability-chip availability-chip--${user.active ? 'positive' : 'neutral'}`}>{user.active ? 'Active' : 'Inactive'}</span></span>
              <span className="staffing-users-workload" role="cell">
                {user.assignmentCount} {user.role === 'TRANSLATOR' ? 'active' : 'project'} {user.assignmentCount === 1 ? 'assignment' : 'assignments'}
                {user.responsibleCount > 0 && <small>{user.responsibleCount} responsible</small>}
              </span>
              <span className="staffing-users-actions" role="cell">
                <button className="button button--secondary button--compact" onClick={() => openEdit(user)} type="button"><Pencil size={14} /> Edit</button>
                {user.active
                  ? <button className="button button--ghost button--compact staffing-users-deactivate" onClick={() => setDeactivateTarget(user)} type="button"><UserRoundX size={14} /> Deactivate</button>
                  : <button className="button button--secondary button--compact" disabled={saving} onClick={() => void reactivate(user)} type="button">Reactivate</button>}
              </span>
            </div>
          ))}
        </div>
      )}

      {form && (
        <div className="notification-dialog-backdrop user-form-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setForm(null) }}>
          <section aria-labelledby="user-form-title" aria-modal="true" className="notification-dialog user-form-dialog" role="dialog">
            <header>
              <div>
                <h2 id="user-form-title">{form.mode === 'create' ? 'Create user' : 'Edit user'}</h2>
                <p className="user-form-subtitle">{form.mode === 'create' ? 'Add a Translator or Chief Editor account.' : 'Update the account profile or reset the password.'}</p>
              </div>
              <button aria-label="Close user form" disabled={saving} onClick={() => setForm(null)} type="button">×</button>
            </header>
            <form className="user-form" onSubmit={(event) => void submitForm(event)}>
              {form.mode === 'create' ? (
                <label>Role
                  <select onChange={(event) => setForm({ ...form, role: event.target.value as UserFormState['role'], assignmentId: '', assignmentRole: 'ASSISTING' })} value={form.role}>
                    <option value="TRANSLATOR">Translator</option>
                    <option value="CHIEF_EDITOR">Chief Editor</option>
                  </select>
                </label>
              ) : (
                <p className="user-form-role-note">Role: <strong>{roleLabel(form.role)}</strong> · role changes are disabled to protect existing assignments.</p>
              )}
              <div className="user-form-grid">
                <label>Full name
                  <input autoComplete="name" maxLength={160} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="First and last name" value={form.fullName} />
                </label>
                <label>Email
                  <input autoComplete="email" maxLength={160} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@example.com" type="email" value={form.email} />
                </label>
              </div>
              <label>{form.mode === 'create' ? 'Initial password' : 'New password (optional)'}
                <input autoComplete="new-password" minLength={form.mode === 'create' ? 8 : undefined} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={form.mode === 'create' ? 'At least 8 characters' : 'Leave empty to keep the current password'} type="password" value={form.password} />
              </label>
              <p className="user-form-note">{form.mode === 'create'
                ? 'Share the initial password through a secure channel. Only its hash is stored.'
                : 'Changing the email changes the sign-in address. Passwords are stored only as hashes.'}</p>

              {form.mode === 'create' && (
                <fieldset className="user-form-assignment">
                  <legend>Assign immediately <span>Optional</span></legend>
                  {form.role === 'TRANSLATOR' ? (
                    <div className="user-form-grid">
                      <label>Activity
                        <select onChange={(event) => setForm({ ...form, assignmentId: event.target.value })} value={form.assignmentId}>
                          <option value="">Assign later</option>
                          {activityOptions.map((activity) => <option key={`${activity.projectId}-${activity.id}`} value={activity.id}>{activity.number} · {activity.name} · {activity.projectName}</option>)}
                        </select>
                      </label>
                      <label>Activity role
                        <select disabled={!form.assignmentId} onChange={(event) => setForm({ ...form, assignmentRole: event.target.value as UserFormState['assignmentRole'] })} value={form.assignmentRole}>
                          <option value="ASSISTING">Supporting translator</option>
                          <option value="RESPONSIBLE">Responsible translator</option>
                        </select>
                      </label>
                    </div>
                  ) : (
                    <div className="user-form-grid">
                      <label>Project
                        <select onChange={(event) => setForm({ ...form, assignmentId: event.target.value })} value={form.assignmentId}>
                          <option value="">Assign later</option>
                          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                        </select>
                      </label>
                      <label>Project role
                        <select disabled={!form.assignmentId} onChange={(event) => setForm({ ...form, assignmentRole: event.target.value as UserFormState['assignmentRole'] })} value={form.assignmentRole}>
                          <option value="ASSISTING">Supporting editor</option>
                          <option value="RESPONSIBLE">Responsible editor</option>
                        </select>
                      </label>
                    </div>
                  )}
                  <p className="user-form-note">The server still enforces ownership, one responsible translator/editor, and quota rules. If assignment fails, the account is kept.</p>
                </fieldset>
              )}

              {formError && <p className="form-alert" role="alert">{formError}</p>}
              <div className="user-form-actions">
                <button className="button button--secondary" disabled={saving} onClick={() => setForm(null)} type="button">Cancel</button>
                <button className="button button--primary" disabled={saving} type="submit">{saving ? 'Saving…' : form.mode === 'create' ? 'Create user' : 'Save changes'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deactivateTarget && (
        <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDeactivateTarget(null) }}>
          <section aria-labelledby="deactivate-user-title" aria-modal="true" className="notification-dialog" role="dialog">
            <header><h2 id="deactivate-user-title">Deactivate account?</h2><button aria-label="Cancel deactivation" disabled={saving} onClick={() => setDeactivateTarget(null)} type="button">×</button></header>
            <p><strong>{deactivateTarget.fullName}</strong> will no longer be able to sign in. Historical records and assignments stay in the system.</p>
            {deactivateTarget.assignmentCount > 0 && <p className="user-form-note">This account currently has {deactivateTarget.assignmentCount} active {deactivateTarget.role === 'TRANSLATOR' ? 'activity' : 'project'} assignments. Reassign active work before relying on this account.</p>}
            <div className="notification-dialog__actions">
              <button className="button button--secondary" disabled={saving} onClick={() => setDeactivateTarget(null)} type="button">Keep account</button>
              <button className="button button--primary" disabled={saving} onClick={() => void deactivate()} type="button">{saving ? 'Deactivating…' : 'Deactivate account'}</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
