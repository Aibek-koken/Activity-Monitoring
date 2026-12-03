import { Activity, ClipboardCheck, LayoutDashboard } from 'lucide-react'

export const managerNavItems = [
  { end: true, icon: <LayoutDashboard size={18} aria-hidden="true" />, label: 'Staffing', to: '/project-manager' },
  { icon: <Activity size={18} aria-hidden="true" />, label: 'Monitoring', to: '/project-manager/monitoring' },
  { icon: <ClipboardCheck size={18} aria-hidden="true" />, label: 'Edit requests', to: '/project-manager/requests' },
]
