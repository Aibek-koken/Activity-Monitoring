import { ClipboardCheck } from 'lucide-react'
import type { AssignedProject } from '../types/review'
import type { WorkspaceNavItem, WorkspaceNavNode } from './WorkspaceLayout'

export function chiefEditorNavigation(
  projects: AssignedProject[],
  selectedProjectId: number | null,
  currentReview?: { projectId: number; projectName: string; label: string },
): WorkspaceNavItem[] {
  const visibleProjects = [...projects]
  if (currentReview && !visibleProjects.some((project) => project.id === currentReview.projectId)) {
    visibleProjects.push({ id: currentReview.projectId, projectName: currentReview.projectName, responsible: false, createdDate: '' })
  }
  visibleProjects.sort((a, b) => a.projectName.localeCompare(b.projectName))

  const subItems: WorkspaceNavNode[] = visibleProjects.map((project) => ({
    label: project.projectName,
    to: `/chief-editor?project=${project.id}`,
    kind: 'folder',
    children: currentReview?.projectId === project.id ? [{ label: currentReview.label }] : undefined,
  }))
  return [{
    icon: <ClipboardCheck size={18} aria-hidden="true" />,
    label: 'Projects',
    to: '/chief-editor',
    subItems: subItems.map((item) => item.to === `/chief-editor?project=${selectedProjectId}` && !currentReview
      ? { ...item, to: undefined, current: true }
      : item),
  }]
}
