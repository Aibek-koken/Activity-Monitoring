import type { ReviewQueueItem } from '../types/review'

export function reviewIsUrgent(review: ReviewQueueItem, now = Date.now()): boolean {
  if (!review.deadlineAt || review.expectedCheckingHours == null) return false
  const deadline = Date.parse(review.deadlineAt)
  const hours = Number(review.expectedCheckingHours)
  if (!Number.isFinite(deadline) || !Number.isFinite(hours)) return false
  return deadline - now <= (hours <= 1 ? 10 : 60) * 60_000
}
