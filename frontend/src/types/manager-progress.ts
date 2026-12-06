import type { ActivityStatus } from './activity'

export interface ManagerActivitySummary {
  activityId: number
  activityNumber: string
  activityName: string
  projectId: number
  projectName: string
  status: ActivityStatus
  createdDate: string
  volumeUnit?: 'PAGES' | 'WORDS' | 'CHARACTERS' | 'LINES'
  volumeUnitLabel?: string
}

export interface ManagerEstimatePoint {
  remainingVolume: number | string
  estimatedTotalVolume?: number | string | null
  historicalEstimateAvailable?: boolean
  weekStartDate: string
  updatedAt: string
}

export interface ManagerActivityProgress {
  activity: ManagerActivitySummary
  workedHours?: number | string | null
  translatedVolume?: number | string | null
  reworkVolume?: number | string | null
  workRecordCount: number
  knownHoursRecordCount: number
  missingHoursRecordCount: number
  reportingTranslatorCount: number
  lastRecordDate?: string | null
  latestEstimate?: ManagerEstimatePoint | null
  estimateHistory?: ManagerEstimatePoint[]
}
