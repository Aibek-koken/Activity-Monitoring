import { describe, expect, it } from 'vitest'
import { chiefEditorNavigation } from './ChiefEditorNavigation'
import { managerNavigation } from './ManagerNavigation'

describe('role navigation configuration', () => {
  it('gives the Chief Editor projects-first flat destinations with live indicators', () => {
    const items = chiefEditorNavigation(
      [{ id: 21, projectName: 'Legal Portal', responsible: true, createdDate: '2026-08-15' }],
      {
        openCount: 4,
        knownExpectedHours: 6,
        missingEstimateCount: 1,
        availableWeeklyHours: 10,
        remainingHours: 4,
        queueExceedsWeek: false,
        completeForecast: false,
      },
    )
    expect(items.map((item) => item.label)).toEqual(['Projects', 'Review queue', 'Workload'])
    expect(items.map((item) => item.to)).toEqual(['/chief-editor', '/chief-editor/queue', '/chief-editor/workload'])
    expect(items[0].indicator).toBe(1)
    expect(items[1].indicator).toBe(4)
    expect(items[2].indicator).toBe('4 h left')
    expect(items.every((item) => (item as { subItems?: unknown }).subItems === undefined)).toBe(true)
  })

  it('gives the Project Manager flat destinations and merges monitoring into one entry', () => {
    const items = managerNavigation()
    expect(items.map((item) => item.label)).toEqual([
      'Command center',
      'Projects',
      'Activity monitoring',
      'Performance',
      'Staffing',
      'Chief Editors',
      'Edit requests',
    ])
    expect(items.map((item) => item.to)).toEqual([
      '/project-manager',
      '/project-manager/projects',
      '/project-manager/progress',
      '/project-manager/performance',
      '/project-manager/staffing',
      '/project-manager/chief-editors',
      '/project-manager/requests',
    ])
    expect(items.some((item) => item.to === '/project-manager/monitoring')).toBe(false)
    expect(items.some((item) => (item as { subItems?: unknown[] }).subItems?.length)).toBe(false)
  })

  it('shows an unknown workload as a dash, never zero', () => {
    const items = chiefEditorNavigation([], null)
    expect(items[0].indicator).toBe('0')
    expect(items[1].indicator).toBe('—')
    expect(items[2].indicator).toBe('—')
  })
})
