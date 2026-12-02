import type { ReviewKind, ReviewWorkload } from './review'

export type CapacityStatus = 'AVAILABLE' | 'FULL' | 'OVERLOADED' | 'UNKNOWN'

export interface ManagerProject {
  projectId: number
  projectName: string
}

export interface ManagerEditor {
  editorId: number
  fullName: string
  initials: string
  active: boolean
  workload: ReviewWorkload
  capacityStatus: CapacityStatus
}

export interface ManagerAssignedEditor {
  editor: ManagerEditor
  responsible: boolean
}

export interface ManagerProjectEditors extends ManagerProject {
  assignedEditors: ManagerAssignedEditor[]
  candidates: ManagerEditor[]
}

export interface ManagerOpenReview {
  reviewId: number
  activityId: number
  activityNumber: string
  activityName: string
  cycleNumber: number
  kind: ReviewKind
  editorId: number
  editorName: string
  expectedCheckingHours?: number | string | null
  submittedAt: string
}

export interface ManagerReviewTransfer {
  reviewId: number
  previousEditorId: number
  editorId: number
  managerId: number
  transferredAt: string
}
