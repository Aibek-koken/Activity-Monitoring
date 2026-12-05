import { BriefcaseBusiness, ClipboardCheck, Gauge } from 'lucide-react'
import { formatCheckingTime, toNumberOrNull } from '../lib/activity-format'
import type { AssignedProject, ReviewWorkload } from '../types/review'
import type { WorkspaceNavItem } from './WorkspaceLayout'

export function chiefEditorNavigation(
  projects: AssignedProject[] = [],
  workload?: ReviewWorkload | null,
): WorkspaceNavItem[] {
  const openCount = workload?.openCount
  const available = toNumberOrNull(workload?.availableWeeklyHours)
  const remaining = toNumberOrNull(workload?.remainingHours)
  let workloadIndicator: string = '—'
  let workloadTone: 'neutral' | 'warning' | 'positive' = 'neutral'
  let workloadLabel = 'Weekly availability not set'
  if (available != null && workload) {
    if (workload.queueExceedsWeek || (remaining != null && remaining < 0)) {
      workloadIndicator = 'Over week'
      workloadTone = 'warning'
      workloadLabel = 'Known queue hours exceed your weekly availability'
    } else if (remaining != null) {
      workloadIndicator = `${formatCheckingTime(remaining)} left`
      workloadTone = 'positive'
      workloadLabel = `${formatCheckingTime(remaining)} of known queue hours remaining this week`
    } else {
      workloadIndicator = `${formatCheckingTime(available)} week`
      workloadLabel = `Weekly availability ${formatCheckingTime(available)}`
    }
  }

  return [
    {
      end: true,
      icon: <ClipboardCheck size={18} aria-hidden="true" />,
      indicator: openCount == null ? '—' : openCount,
      indicatorLabel: openCount == null ? 'Open version count unavailable' : `${openCount} open versions`,
      indicatorTone: workload?.queueExceedsWeek ? 'warning' : 'neutral',
      label: 'Review queue',
      to: '/chief-editor',
    },
    {
      icon: <Gauge size={18} aria-hidden="true" />,
      indicator: workloadIndicator,
      indicatorLabel: workloadLabel,
      indicatorTone: workloadTone,
      label: 'Workload',
      to: '/chief-editor/workload',
    },
    {
      icon: <BriefcaseBusiness size={18} aria-hidden="true" />,
      indicator: projects.length === 0 ? '0' : projects.length,
      indicatorLabel: `${projects.length} assigned ${projects.length === 1 ? 'project' : 'projects'}`,
      label: 'My projects',
      to: '/chief-editor/projects',
    },
  ]
}
