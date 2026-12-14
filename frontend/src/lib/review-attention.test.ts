import { describe, expect, it } from 'vitest'
import type { ReviewQueueItem } from '../types/review'
import { reviewIsUrgent } from './review-attention'

const now = Date.parse('2026-12-14T12:00:00Z')
function review(hours: number, minutesLeft: number): ReviewQueueItem {
  return { id: 1, activityId: 1, activityNumber: 'A-1', activityName: 'Text', projectId: 1,
    projectName: 'Project', cycleNumber: 1, kind: 'WEEKLY', submittedAt: new Date(now).toISOString(),
    expectedCheckingHours: hours, hasDocument: true, annotationCount: 0,
    deadlineAt: new Date(now + minutesLeft * 60_000).toISOString() }
}

describe('review attention thresholds', () => {
  it('turns red at one hour for longer reviews', () => {
    expect(reviewIsUrgent(review(2, 61), now)).toBe(false)
    expect(reviewIsUrgent(review(2, 60), now)).toBe(true)
  })

  it('turns red at ten minutes for reviews of one hour or less', () => {
    expect(reviewIsUrgent(review(1, 11), now)).toBe(false)
    expect(reviewIsUrgent(review(1, 10), now)).toBe(true)
    expect(reviewIsUrgent(review(0.5, -2), now)).toBe(true)
  })
})
