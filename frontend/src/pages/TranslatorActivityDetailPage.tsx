import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRight, ChevronDown, ClipboardList, Download, Eye, FileUp, FolderOpen, Highlighter, Languages, Pencil, Plus, RefreshCw, Save } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { NoDataPanel, NotReportedRow } from '../components/Presentation'
import { PageTemplate } from '../components/PageTemplate'
import { ReviewMarkedDocumentDialog } from '../components/ReviewMarkedDocumentDialog'
import { TranslatorReviewHistory } from '../components/TranslatorReviewHistory'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { activityStatusLabels, formatCheckingTime, formatDate, formatDateTimeInAlmaty, formatPages, formatVolume, formatWeekRange, formatWorkHours, statusClassName, toNumberOrNull } from '../lib/activity-format'
import { ApiError, editRequestApi, reminderApi, translatorActivityApi } from '../lib/api'
import type { WorkRecordEditRequest } from '../types/edit-request'
import { latestAllowedRecordDateString, todayLocalDateString } from '../lib/date'
import { validateRecordDate, validateTranslatedVolume, validateWorkTime } from '../lib/validation'
import type { ActivityDetail, ReviewCycle, WorkRecord } from '../types/activity'

export type TranslatorActivitySection = 'overview' | 'daily' | 'estimate' | 'versions'

const sectionLabels: Record<TranslatorActivitySection, string> = {
  overview: 'Overview',
  daily: 'Daily record',
  estimate: 'Weekly estimate',
  versions: 'Versions',
}

interface RecordFieldErrors {
  recordDate?: string
  translatedVolume?: string
  workHours?: string
  workMinutes?: string
  reworkPages?: string
}

type PendingSave =
  | {
      kind: 'record'
      date: string
      translatedVolume: number
      workHours: number | null
      reworkPages?: number
      recordToUpdate: WorkRecord | null
      approvedEditId?: number
    }
  | { kind: 'estimate'; value: number }

function validateReworkPages(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(trimmed)) {
    return 'Use a number with up to 2 decimal places.'
  }
  const number = Number(trimmed)
  if (number < 0 || number > 1000) return 'Rework pages must be between 0 and 1,000.'
  return undefined
}

function inputValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

function recordMatches(record: WorkRecord, recordId: number | null): boolean {
  return recordId !== null && record.id === recordId
}

function workTimeParts(value: number | string | null | undefined): { hours: string; minutes: string } {
  const decimalHours = toNumberOrNull(value)
  if (decimalHours === null) {
    return { hours: '', minutes: '' }
  }

  const totalMinutes = Math.round(decimalHours * 60)
  return {
    hours: String(Math.floor(totalMinutes / 60)),
    minutes: String(totalMinutes % 60),
  }
}

function workTimePayload(hoursValue: string, minutesValue: string): number | null {
  const hoursTrimmed = hoursValue.trim()
  const minutesTrimmed = minutesValue.trim()
  if (!hoursTrimmed && !minutesTrimmed) {
    return null
  }

  const hours = hoursTrimmed ? Number(hoursTrimmed) : 0
  const minutes = minutesTrimmed ? Number(minutesTrimmed) : 0
  return Number((hours + minutes / 60).toFixed(2))
}

export function TranslatorActivityDetailPage({ section = 'overview' }: { section?: TranslatorActivitySection }) {
  const { activityId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { notify, flash } = useMutationFeedback()
  const [activity, setActivity] = useState<ActivityDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [recordDate, setRecordDate] = useState('')
  const [translatedVolume, setTranslatedVolume] = useState('')
  const [reworkPages, setReworkPages] = useState('')
  const [workHours, setWorkHours] = useState('')
  const [workMinutes, setWorkMinutes] = useState('')
  const [fieldErrors, setFieldErrors] = useState<RecordFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [editingRecordId, setEditingRecordId] = useState<number | null>(null)
  const [editRequests, setEditRequests] = useState<WorkRecordEditRequest[]>([])
  const [requestedRecordId, setRequestedRecordId] = useState<number | null>(null)
  const [requestReason, setRequestReason] = useState('')
  const [requestError, setRequestError] = useState<string | null>(null)
  const [requestSaving, setRequestSaving] = useState(false)
  const [showReceipt, setShowReceipt] = useState(true)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [historyFrom, setHistoryFrom] = useState('')
  const [historyTo, setHistoryTo] = useState('')
  const [estimateValue, setEstimateValue] = useState('')
  const [estimateError, setEstimateError] = useState<string | null>(null)
  const [estimateSuccess, setEstimateSuccess] = useState<string | null>(null)
  const [isEstimateSaving, setIsEstimateSaving] = useState(false)
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null)
  const [isFinishConfirming, setIsFinishConfirming] = useState(false)
  const [isLifecycleSaving, setIsLifecycleSaving] = useState(false)
  const [lifecycleError, setLifecycleError] = useState<string | null>(null)
  const [lifecycleSuccess, setLifecycleSuccess] = useState<string | null>(null)
  const [submissionFile, setSubmissionFile] = useState<File | null>(null)
  const [weeklyFile, setWeeklyFile] = useState<File | null>(null)
  const [correctedFile, setCorrectedFile] = useState<File | null>(null)
  const [markedReview, setMarkedReview] = useState<ReviewCycle | null>(null)
  const [reviews, setReviews] = useState<ReviewCycle[]>([])
  const [isReviewsLoading, setIsReviewsLoading] = useState(false)
  const [reviewsError, setReviewsError] = useState<string | null>(null)
  const [isReviewHistoryOpen, setIsReviewHistoryOpen] = useState(location.hash === '#review-history')
  const [attachingReviewId, setAttachingReviewId] = useState<number | null>(null)
  const [attachmentError, setAttachmentError] = useState<string | null>(null)
  const loadedActivityId = activity?.id
  // Keep the form's initial day stable while the page is open. A midnight
  // rollover must not reset an older record the translator is editing.
  const [todayLocal] = useState(todayLocalDateString)
  const latestAllowedDate = latestAllowedRecordDateString()
  const workRecords = useMemo(() => activity?.workRecords ?? [], [activity?.workRecords])
  const savedEstimateValue = activity?.currentWeekEstimate == null
    ? ''
    : inputValue(toNumberOrNull(activity.currentWeekEstimate.remainingTextVolume) ?? 0)
  const hasRecordDraft = Boolean(
    translatedVolume.trim() || reworkPages.trim() || workHours.trim() || workMinutes.trim()
    || recordDate !== todayLocal,
  )
  const hasEstimateDraft = Boolean(activity && estimateValue !== savedEstimateValue)
  useUnsavedChanges((hasRecordDraft || hasEstimateDraft) && !isSaving && !isEstimateSaving)
  const isHistoryRangeInvalid = Boolean(historyFrom && historyTo && historyFrom > historyTo)
  const visibleWorkRecords = useMemo(() => workRecords.filter((record) => (
    (!historyFrom || record.recordDate >= historyFrom) && (!historyTo || record.recordDate <= historyTo)
  )), [historyFrom, historyTo, workRecords])
  const editingRecord = useMemo(
    () => workRecords.find((record) => recordMatches(record, editingRecordId)) ?? null,
    [editingRecordId, workRecords],
  )
  const requestedRecord = workRecords.find((record) => recordMatches(record, requestedRecordId)) ?? null
  const approvedEdit = editRequests.find((request) => request.workRecordId === editingRecordId && request.status === 'APPROVED')
  const isEstimateHistoryOnly = activity != null
    && activity.status !== 'ASSIGNED'
    && activity.status !== 'IN_PROGRESS'
  const latestReview = reviews[0] ?? null
  const latestCorrectionReview = reviews.find((review) => review.result === 'CORRECTION_REQUESTED') ?? null
  const hasPendingCorrection = latestReview?.result === 'CORRECTION_REQUESTED'
  const hasOutstandingRework = (toNumberOrNull(activity?.rework?.outstandingReworkPages) ?? 0) > 0
  const isFinalCorrection = activity?.status === 'CORRECTION_REQUIRED'
  const canRecordReworkOnly = isFinalCorrection || hasOutstandingRework

  const fillFormFromRecord = (record: WorkRecord, clearMessages = true) => {
    setEditingRecordId(record.id)
    setRecordDate(record.recordDate)
    setTranslatedVolume(toNumberOrNull(record.translatedVolume) == null ? '' : inputValue(Number(record.translatedVolume)))
    setReworkPages(inputValue(toNumberOrNull(record.reworkPages) ?? 0) === '0' ? '' : inputValue(toNumberOrNull(record.reworkPages) ?? 0))
    const recordWorkTime = workTimeParts(record.workHours)
    setWorkHours(recordWorkTime.hours)
    setWorkMinutes(recordWorkTime.minutes)
    setFieldErrors({})
    if (clearMessages) {
      setFormError(null)
      setFormSuccess(null)
    }
  }

  const startNewRecord = () => {
    setEditingRecordId(null)
    setRecordDate(todayLocalDateString())
    setTranslatedVolume('')
    setReworkPages('')
    setWorkHours('')
    setWorkMinutes('')
    setFieldErrors({})
    setFormError(null)
    setFormSuccess(null)
  }

  const loadEditRequests = useCallback(async () => {
    try {
      const response = await editRequestApi.translatorList()
      setEditRequests(response.requests)
    } catch { setRequestError('Edit request status could not be loaded.') }
  }, [])

  const sendEditRequest = async (event: FormEvent) => {
    event.preventDefault()
    if (!activity || requestedRecordId == null || !requestReason.trim()) {
      setRequestError('Enter a reason for the change.')
      return
    }
    setRequestSaving(true)
    setRequestError(null)
    try {
      await editRequestApi.create(activity.id, requestedRecordId, requestReason.trim())
      await loadEditRequests()
      notify({ message: `Edit request sent · ${activity.activityNumber} · ${formatDate(workRecords.find((record) => record.id === requestedRecordId)?.recordDate)}`, tone: 'success' })
      flash('daily-history', 'Requested')
      setRequestedRecordId(null)
      setRequestReason('')
    } catch (caught) {
      setRequestError(caught instanceof ApiError ? caught.message : 'Edit request could not be sent.')
    } finally { setRequestSaving(false) }
  }

  const loadReviews = useCallback(async (id: number) => {
    setIsReviewsLoading(true)
    setReviewsError(null)
    setReviews([])
    try {
      const response = await translatorActivityApi.reviews(id)
      setReviews(response.reviews)
    } catch {
      setReviewsError('Review history could not be loaded.')
    } finally {
      setIsReviewsLoading(false)
    }
  }, [])

  const loadActivity = useCallback(async () => {
    const parsedId = Number(activityId)
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      setActivity(null)
      setError('Activity not found or not assigned to you.')
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)
    setFormError(null)
    setFormSuccess(null)
    try {
      const loadedActivity = await translatorActivityApi.get(parsedId)
      setActivity(loadedActivity)
      void reminderApi.markActivitySeen(parsedId).catch(() => {})
      void loadEditRequests()
      if (loadedActivity.responsible) {
        void loadReviews(parsedId)
      } else {
        setReviews([])
        setReviewsError(null)
      }
    } catch {
      setActivity(null)
      setError('Activity not found or not assigned to you.')
    } finally {
      setIsLoading(false)
    }
  }, [activityId, loadReviews, loadEditRequests])

  useEffect(() => {
    void loadActivity()
  }, [loadActivity])

  useEffect(() => {
    if (!activity?.responsible || activity.status !== 'UNDER_CHECKING') return
    let cancelled = false
    const refreshChecking = async () => {
      try {
        const [detail, history] = await Promise.all([
          translatorActivityApi.get(activity.id), translatorActivityApi.reviews(activity.id),
        ])
        if (!cancelled) {
          setActivity(detail)
          setReviews(history.reviews)
        }
      } catch { /* Keep the last visible checking state during a temporary network error. */ }
    }
    const timer = window.setInterval(() => { if (!document.hidden) void refreshChecking() }, 45000)
    window.addEventListener('focus', refreshChecking)
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('focus', refreshChecking) }
  }, [activity?.id, activity?.responsible, activity?.status])

  useEffect(() => {
    if (location.hash === '#review-history') setIsReviewHistoryOpen(true)
  }, [location.hash])

  // Keep older notification/bookmark anchors working after the section split.
  useEffect(() => {
    const legacy: Record<string, TranslatorActivitySection> = {
      '#details': 'versions',
      '#weekly-estimate': 'estimate',
      '#daily-entry': 'daily',
      '#daily-history': 'daily',
      '#weekly-submit': 'versions',
      '#correction': 'versions',
      '#review-history': 'versions',
    }
    const target = legacy[location.hash]
    if (!target || !activityId) return
    if (location.hash === '#review-history') setIsReviewHistoryOpen(true)
    if (target !== section) {
      navigate(`/translator/activities/${activityId}/${target}${location.search}`, { replace: true })
    }
  }, [activityId, location.hash, location.search, navigate, section])

  useEffect(() => {
    if (loadedActivityId && (location.hash === '#daily-entry' || location.hash === '#weekly-submit')) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView?.({ block: 'start' })
    }
  }, [loadedActivityId, location.hash])

  useEffect(() => {
    if (loadedActivityId && (location.hash === '#correction' || location.hash === '#review-history')) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView?.({ block: 'start' })
    }
  }, [loadedActivityId, location.hash, reviews])

  useLayoutEffect(() => {
    if (!activity) return

    setEstimateValue(activity.currentWeekEstimate == null
      ? ''
      : inputValue(toNumberOrNull(activity.currentWeekEstimate.remainingTextVolume) ?? 0))

    setEditingRecordId(null)
    setRecordDate(todayLocal)
    setTranslatedVolume('')
    setReworkPages('')
    setWorkHours('')
    setWorkMinutes('')
    setFieldErrors({})
    setFormError(null)
  }, [activity, todayLocal])

  const clearFieldError = (field: keyof RecordFieldErrors) => {
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
    setFormError(null)
    setFormSuccess(null)
  }

  const handleRecordSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activity) return

    const workTimeErrors = validateWorkTime(workHours, workMinutes)
    const nextErrors: RecordFieldErrors = {
      recordDate: editingRecord ? undefined : validateRecordDate(recordDate, latestAllowedDate) ?? undefined,
      translatedVolume: canRecordReworkOnly ? undefined : validateTranslatedVolume(translatedVolume) ?? undefined,
      reworkPages: validateReworkPages(reworkPages),
      ...workTimeErrors,
    }

    if (nextErrors.recordDate || nextErrors.translatedVolume || nextErrors.workHours || nextErrors.workMinutes || nextErrors.reworkPages) {
      setFieldErrors(nextErrors)
      setFormError(null)
      setFormSuccess(null)
      return
    }

    const existingRecordForDate = workRecords.find((record) => record.recordDate === recordDate) ?? null
    if (!editingRecord && existingRecordForDate) {
      setFormError('A record already exists for this date. Request permission to edit it from Daily history.')
      return
    }
    if (editingRecord && !approvedEdit) {
      setFormError('A Project Manager must approve one edit before this record can change.')
      return
    }

    setPendingSave({
      kind: 'record',
      date: recordDate,
      translatedVolume: canRecordReworkOnly && !translatedVolume.trim() ? 0 : Number(translatedVolume.trim()),
      workHours: workTimePayload(workHours, workMinutes),
      ...(reworkPages.trim() ? { reworkPages: Number(reworkPages.trim()) } : {}),
      recordToUpdate: editingRecord,
      approvedEditId: approvedEdit?.id,
    })
  }

  const nextStepAfterSave = (updated: ActivityDetail) => {
    if (!updated.currentWeekEstimate) {
      return { label: 'Add weekly estimate', to: `/translator/activities/${updated.id}/estimate${location.search}` }
    }
    if (updated.permissions?.canFinish) {
      return { label: 'Finish activity', to: `/translator/activities/${updated.id}/versions${location.search}` }
    }
    return undefined
  }

  const returnToList = (updated: ActivityDetail, badge: string, tone: 'saved' | 'complete') => {
    navigate('/translator', {
      state: { highlightActivityId: updated.id, highlightBadge: badge, highlightTone: tone },
    })
  }

  const commitRecordSave = async (pending: Extract<PendingSave, { kind: 'record' }>) => {
    if (!activity) return
    setIsSaving(true)
    setFieldErrors({})
    setFormError(null)
    setFormSuccess(null)
    const recordToUpdate = pending.recordToUpdate
    const payload = {
      translatedVolume: pending.translatedVolume,
      workHours: pending.workHours,
      ...(pending.reworkPages != null ? { reworkPages: pending.reworkPages } : {}),
    }
    try {
      const updatedActivity = recordToUpdate
        ? await translatorActivityApi.updateWorkRecord(activity.id, recordToUpdate.id, { ...payload, editRequestId: pending.approvedEditId })
        : await translatorActivityApi.createWorkRecord(activity.id, { recordDate: pending.date, ...payload })
      setActivity(updatedActivity)
      setEditingRecordId(recordToUpdate?.id ?? null)
      setFormSuccess(recordToUpdate ? 'Daily record updated.' : 'Daily record saved.')
      notify({
        message: `${recordToUpdate ? 'Daily record updated' : 'Daily record saved'} · ${activity.activityNumber} · ${formatPages(payload.translatedVolume)} on ${formatDate(pending.date)}`,
        tone: 'success',
        nextAction: nextStepAfterSave(updatedActivity),
      })
      if (recordToUpdate) void loadEditRequests()
      setPendingSave(null)
      returnToList(updatedActivity, recordToUpdate ? 'Record updated' : 'Record saved', 'saved')
    } catch (saveError) {
      if (saveError instanceof ApiError) {
        setFieldErrors(saveError.fieldErrors)
        setFormError(saveError.message)
        if (saveError.status === 409) {
          await loadActivity()
          setFormError('A record for this date already exists. Select it in the history and save changes.')
        }
      } else {
        setFormError('Daily record could not be saved. Try again.')
      }
      setPendingSave(null)
    } finally {
      setIsSaving(false)
    }
  }

  const handleEstimateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activity || isEstimateSaving) return

    const value = estimateValue.trim()
    if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) {
      setEstimateError('Enter a non-negative number with up to 2 decimal places.')
      setEstimateSuccess(null)
      return
    }
    setEstimateError(null)
    setEstimateSuccess(null)
    setPendingSave({ kind: 'estimate', value: Number(value) })
  }

  const commitEstimateSave = async (pending: Extract<PendingSave, { kind: 'estimate' }>) => {
    if (!activity) return
    setIsEstimateSaving(true)
    setEstimateError(null)
    setEstimateSuccess(null)
    const previousEstimate = toNumberOrNull(activity.currentWeekEstimate?.remainingTextVolume)
    try {
      const updated = await translatorActivityApi.saveCurrentEstimate(activity.id, pending.value)
      setActivity(updated)
      setEstimateSuccess('Weekly estimate saved.')
      notify({
        message: `Weekly estimate saved · ${activity.activityNumber} · ${formatPages(pending.value)} remaining`,
        tone: 'success',
        undo: previousEstimate == null ? undefined : {
          mode: 'inverse',
          run: async () => {
            await translatorActivityApi.saveCurrentEstimate(activity.id, previousEstimate)
            await loadActivity()
          },
          revertedMessage: `Weekly estimate restored to ${formatPages(previousEstimate)}`,
        },
        nextAction: pending.value === 0 && updated.permissions?.canFinish
          ? { label: 'Finish activity', to: `/translator/activities/${updated.id}/versions${location.search}` }
          : nextStepAfterSave(updated),
      })
      setPendingSave(null)
      returnToList(updated, pending.value === 0 ? 'Ready to finish' : 'Estimate saved', 'saved')
    } catch (saveError) {
      setEstimateError(saveError instanceof ApiError
        ? saveError.fieldErrors.remainingTextVolume ?? saveError.message
        : 'Weekly estimate could not be saved. Try again.')
      if (saveError instanceof ApiError && saveError.status === 409) {
        await loadActivity()
      }
      setPendingSave(null)
    } finally {
      setIsEstimateSaving(false)
    }
  }

  const confirmPendingSave = () => {
    if (!pendingSave) return
    if (pendingSave.kind === 'record') void commitRecordSave(pendingSave)
    else void commitEstimateSave(pendingSave)
  }

  const handleFinish = async () => {
    if (!activity || isLifecycleSaving) return
    setIsLifecycleSaving(true)
    setLifecycleError(null)
    setLifecycleSuccess(null)
    try {
      const updated = await translatorActivityApi.finish(activity.id)
      setActivity(updated)
      setIsFinishConfirming(false)
      setLifecycleSuccess('Activity finished.')
      notify({
        message: `${activity.activityNumber} finished · ${activity.activityName}`,
        tone: 'success',
        nextAction: updated.permissions?.canSubmitForChecking
          ? { label: 'Submit final version', to: `/translator/activities/${updated.id}/versions${location.search}` }
          : undefined,
      })
      returnToList(updated, 'Finished', 'complete')
    } catch (actionError) {
      setLifecycleError(actionError instanceof ApiError
        ? actionError.message
        : 'The activity could not be updated. Try again.')
      if (actionError instanceof ApiError && actionError.status === 409) {
        await loadActivity()
      }
    } finally {
      setIsLifecycleSaving(false)
    }
  }

  const handleDocumentSubmit = async (event: FormEvent<HTMLFormElement>, action: 'submit' | 'weekly' | 'resubmit') => {
    event.preventDefault()
    if (!activity || isLifecycleSaving) return
    const file = action === 'submit' ? submissionFile : action === 'weekly' ? weeklyFile : correctedFile
    if (!file) {
      setLifecycleError(`Choose ${action === 'resubmit' ? 'a corrected' : action === 'weekly' ? 'this week\'s' : 'a final'} PDF or DOCX file.`)
      setLifecycleSuccess(null)
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setLifecycleError('Choose a PDF or DOCX no larger than 10 MiB.')
      return
    }
    const weeklyEstimate = estimateValue.trim()
    if (action === 'weekly' && (!/^\d{1,12}(?:\.\d{1,2})?$/.test(weeklyEstimate) || !Number.isFinite(Number(weeklyEstimate)))) {
      setLifecycleError('Enter the pages remaining this week before sending the file.')
      return
    }

    setIsLifecycleSaving(true)
    setLifecycleError(null)
    setLifecycleSuccess(null)
    try {
      const updated = action === 'submit'
        ? await translatorActivityApi.submitForChecking(activity.id, file)
        : action === 'weekly'
          ? await translatorActivityApi.submitWeeklyVersionWithEstimate(activity.id, Number(weeklyEstimate), file)
          : await translatorActivityApi.resubmitForChecking(activity.id, file)
      setActivity(updated)
      setSubmissionFile(null)
      setWeeklyFile(null)
      setCorrectedFile(null)
      setLifecycleSuccess(action === 'submit'
        ? 'Final version submitted for checking.'
        : action === 'weekly'
          ? 'This week\'s version sent. You can keep recording daily work.'
          : 'Corrected document submitted for checking.')
      notify({
        message: action === 'submit'
          ? `Final version submitted · ${activity.activityNumber}`
          : action === 'weekly'
            ? `Weekly version sent · ${activity.activityNumber}`
            : `Corrected version submitted · ${activity.activityNumber}`,
        tone: 'success',
      })
      flash(action === 'resubmit' ? 'correction' : 'activity-identity', action === 'weekly' ? 'Sent' : 'Submitted')
      if (action === 'weekly') {
        navigate('/translator', { state: { highlightActivityId: activity.id, highlightBadge: 'Sent', highlightTone: 'saved' } })
      } else {
        setShowReceipt(true)
        navigate(`/translator/activities/${activity.id}/overview${location.search}`, { replace: true })
      }
      await loadReviews(activity.id)
    } catch (actionError) {
      setLifecycleError(actionError instanceof ApiError
        ? actionError.message
        : 'The document could not be uploaded. Try again.')
      if (actionError instanceof ApiError && actionError.status === 409) {
        await loadActivity()
      }
    } finally {
      setIsLifecycleSaving(false)
    }
  }

  const handleLegacyAttachment = async (reviewId: number, file: File) => {
    if (!activity || attachingReviewId != null) return
    setAttachingReviewId(reviewId)
    setAttachmentError(null)
    try {
      const updatedReview = await translatorActivityApi.attachLegacyDocument(activity.id, reviewId, file)
      setReviews((current) => current.map((review) => review.id === reviewId ? updatedReview : review))
      setLifecycleSuccess('Document attached to the existing review.')
    } catch (actionError) {
      setAttachmentError(actionError instanceof ApiError
        ? actionError.message
        : 'The document could not be attached. Try again.')
      if (actionError instanceof ApiError && actionError.status === 409) {
        await loadReviews(activity.id)
      }
    } finally {
      setAttachingReviewId(null)
    }
  }

  const sectionLink = (target: TranslatorActivitySection) => `/translator/activities/${activity?.id ?? activityId}/${target}${location.search}`
  const sectionItems = (['overview', 'daily', 'estimate', 'versions'] as TranslatorActivitySection[]).map((item) => ({
    label: sectionLabels[item],
    to: sectionLink(item),
  }))
  const pageTitle = activity ? `${activity.activityName} — ${sectionLabels[section]}` : 'Activity'
  const breadcrumb = activity
    ? [
        { label: 'Assigned activities', to: `/translator${location.search}` },
        { label: activity.projectName, to: `/translator${location.search}` },
        { label: activity.activityNumber },
      ]
    : [{ label: 'Assigned activities', to: '/translator' }]
  const receiptShown = Boolean(
    section === 'overview'
    && activity?.responsible
    && showReceipt
    && (activity.status === 'UNDER_CHECKING' || activity.status === 'COMPLETED'),
  )
  const loggedVolume = workRecords.length
  const missingItems: { label: string; reason: string }[] = []
  if (loggedVolume === 0) missingItems.push({ label: 'Logged volume', reason: 'no daily records yet' })
  if (!activity?.rework?.hasWeeklyEstimate) missingItems.push({ label: 'Remaining volume', reason: 'no weekly estimate yet' })
  if (activity?.rework?.outstandingReworkPages == null) missingItems.push({ label: 'Unfinished rework', reason: 'not reported' })

  let nextActionTitle = 'Nothing is waiting for you'
  let nextActionBody = 'Your current work is with the Chief Editor. This page updates when a decision arrives.'
  let nextActionLabel = ''
  let nextActionTo = ''
  if (activity) {
    if (hasPendingCorrection) {
      nextActionTitle = 'Corrections requested'
      nextActionBody = `Review the editor’s feedback, correct the document and record any rework pages for ${activity.activityNumber}.`
      nextActionLabel = 'Open correction'
      nextActionTo = sectionLink('versions')
    } else if (activity.permissions?.canFinish) {
      nextActionTitle = 'Translation ready to finish'
      nextActionBody = 'You reported 0 pages remaining. Finishing locks records and unlocks the final submission.'
      nextActionLabel = 'Review and finish'
      nextActionTo = sectionLink('versions')
    } else if ((activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS') && activity.responsible && activity.permissions?.canSubmitWeeklyVersion) {
      nextActionTitle = 'This week’s version can be sent'
      nextActionBody = 'Send the current PDF or DOCX for checking. Daily work stays open.'
      nextActionLabel = 'Open versions'
      nextActionTo = sectionLink('versions')
    } else if (activity.status === 'FINISHED' && activity.responsible) {
      nextActionTitle = activity.permissions?.canSubmitForChecking ? 'Final version ready to submit' : 'Waiting for a Chief Editor'
      nextActionBody = activity.permissions?.canSubmitForChecking
        ? 'Records are locked. Upload the final document for the responsible Chief Editor.'
        : 'A Project Manager must assign a responsible Chief Editor before final submission.'
      nextActionLabel = 'Open versions'
      nextActionTo = sectionLink('versions')
    } else if (activity.permissions?.canEditWorkRecords) {
      nextActionTitle = activity.progress?.lastRecordDate === todayLocalDateString()
        ? 'Today’s work is recorded'
        : 'Record today’s work'
      nextActionBody = activity.progress?.lastRecordDate === todayLocalDateString()
        ? 'You can update this week’s remaining estimate while work continues.'
        : `Add the pages and time you worked on ${activity.activityNumber}.`
      nextActionLabel = activity.progress?.lastRecordDate === todayLocalDateString() ? 'Open daily record' : 'Record daily work'
      nextActionTo = sectionLink('daily')
    } else if (activity.status === 'UNDER_CHECKING') {
      nextActionTitle = 'With the Chief Editor'
      nextActionBody = latestReview?.expectedCheckingHours != null
        ? `Estimated checking time: ${formatCheckingTime(latestReview.expectedCheckingHours)}.`
        : 'The activity is under checking. Records are read-only until the editor responds.'
      nextActionLabel = 'View versions'
      nextActionTo = sectionLink('versions')
    } else if (activity.status === 'COMPLETED') {
      nextActionTitle = 'Activity completed'
      nextActionBody = 'The final version was approved. Your work and version history remain available.'
      nextActionLabel = 'View versions'
      nextActionTo = sectionLink('versions')
    }
  }

  const hasVersionPanels = Boolean(activity) && (
    Boolean(activity?.permissions?.canFinish)
    || Boolean(activity?.permissions?.canSubmitWeeklyVersion && (activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS') && activity.responsible && !hasPendingCorrection)
    || Boolean((activity?.status === 'ASSIGNED' || activity?.status === 'IN_PROGRESS') && latestReview && latestReview.result == null)
    || Boolean(activity?.status === 'FINISHED' && activity.responsible)
    || Boolean(hasPendingCorrection && activity?.responsible)
    || activity?.status === 'UNDER_CHECKING'
  )

  return (
    <WorkspaceLayout role="TRANSLATOR" title={section === 'overview' ? 'Activity overview' : sectionLabels[section]}>
      <PageTemplate
        backLabel="Activities"
        backTo={`/translator${location.search}`}
        breadcrumb={breadcrumb}
        description={activity ? (
          <span className="page-description-line">
            <span>{activity.activityNumber}</span>
            <span className={statusClassName(activity.status)}>{activityStatusLabels[activity.status]}</span>
            <span>{activity.responsible ? 'Responsible translator' : 'Assisting translator'}</span>
            <span>{activity.projectName}</span>
            {section !== 'overview' && (
              <>
                <span>Logged by you:</span>
                <strong>{loggedVolume === 0 ? 'Not reported' : formatPages(activity.progress?.totalTranslatedVolume)}</strong>
              </>
            )}
          </span>
        ) : undefined}
        sectionNav={activity ? sectionItems : undefined}
        title={pageTitle}
      >
        {isLoading && (
          <section className="activity-detail activity-detail--loading" aria-busy="true" aria-label="Loading activity details">
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--body" />
            <span className="skeleton skeleton--body" />
          </section>
        )}

        {!isLoading && error && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <div>
              <h2>Activity unavailable</h2>
              <p>{error}</p>
            </div>
            <button className="button button--secondary" type="button" onClick={() => void loadActivity()}>
              <RefreshCw size={17} aria-hidden="true" />
              Retry
            </button>
          </section>
        )}

        {!isLoading && activity && (
          <>
            {section === 'overview' && (
              <>
                {receiptShown ? (
                  <section className="activity-receipt" aria-labelledby="activity-receipt-title">
                    <span className="activity-receipt__icon" aria-hidden="true"><ClipboardList size={32} /></span>
                    <p className="activity-receipt__number">{activity.activityNumber}</p>
                    <h2 id="activity-receipt-title">{activity.status === 'COMPLETED' ? 'Activity completed' : 'Your final version is with the Chief Editor'}</h2>
                    <p>{activity.status === 'COMPLETED'
                      ? `${activity.activityName} was approved. Your work and version history are ready to view.`
                      : `Great work. You submitted ${activity.activityName} for checking. We’ll notify you when the editor responds.`}</p>
                    {latestReview?.expectedCheckingHours != null && activity.status === 'UNDER_CHECKING' &&
                      <p>Estimated checking time: {formatCheckingTime(latestReview.expectedCheckingHours)}</p>}
                    <div className="activity-receipt__actions">
                      <Link className="button button--primary" to="/translator">Back to activities</Link>
                      <Link className="button button--secondary" onClick={() => setShowReceipt(false)} to={sectionLink('versions')}>View activity details</Link>
                    </div>
                  </section>
                ) : (
                  <div className="activity-section-stack">
                    <div className="activity-workspace-card" id="activity-identity">
                      <header className="activity-detail">
                        <div className="activity-detail__identity">
                          <span className="activity-detail__mark" aria-hidden="true"><Languages size={24} /></span>
                          <div className="activity-detail__copy">
                            <div className="activity-detail__context">
                              <span>{activity.activityNumber}</span>
                              <span className={statusClassName(activity.status)}>{activityStatusLabels[activity.status]}</span>
                              <span className="assignment-pill">{activity.responsible ? 'Responsible' : 'Assisting'}</span>
                            </div>
                            <h2>{activity.activityName}</h2>
                            <p className="activity-detail__project"><FolderOpen aria-hidden="true" size={16} />{activity.projectName}</p>
                          </div>
                        </div>
                        <div className="activity-detail__volume">
                          <span>Logged by you</span>
                          <strong>{loggedVolume === 0 ? '—' : formatPages(activity.progress?.totalTranslatedVolume)}</strong>
                          <small>{loggedVolume === 0 ? 'No records yet' : `${loggedVolume} ${loggedVolume === 1 ? 'record' : 'records'}`}</small>
                        </div>
                      </header>

                      <section className="rework-strip" aria-label="Pages remaining overview">
                        <div>
                          <span>This week remaining</span>
                          <strong>{activity.rework?.hasWeeklyEstimate && activity.rework.remainingPages != null
                            ? formatPages(activity.rework.remainingPages)
                            : 'Not set'}</strong>
                        </div>
                        <div>
                          <span>Unfinished rework</span>
                          <strong className={hasOutstandingRework ? 'rework-strip__attention' : undefined}>
                            {activity.rework?.outstandingReworkPages == null ? 'Not reported' : formatPages(activity.rework.outstandingReworkPages)}
                          </strong>
                          {(toNumberOrNull(activity.rework?.correctionPages) ?? 0) > 0 && (
                            <small>{activity.rework?.reworkRecordedPages == null ? 'Rework not reported' : formatVolume(activity.rework.reworkRecordedPages)} of {formatVolume(activity.rework?.correctionPages)} reworked</small>
                          )}
                        </div>
                        <div>
                          <span>Total remaining</span>
                          <strong>{activity.rework?.totalRemainingPages == null || (!activity.rework.hasWeeklyEstimate && !hasOutstandingRework)
                            ? 'Not set'
                            : formatPages(activity.rework.totalRemainingPages)}</strong>
                        </div>
                      </section>
                    </div>

                    <section className="translator-next" aria-labelledby="next-action-title" data-testid="translator-next-action">
                      <span className="translator-next__eyebrow">Next action</span>
                      <h2 id="next-action-title">{nextActionTitle}</h2>
                      <p>{nextActionBody}</p>
                      {nextActionTo && <Link className="button button--primary" data-primary-action="true" to={nextActionTo}>{nextActionLabel} <ArrowRight aria-hidden="true" size={17} /></Link>}
                    </section>

                    <div className="overview-metrics">
                      <article className="overview-metric">
                        <span>This week remaining</span>
                        <strong>{activity.rework?.hasWeeklyEstimate && activity.rework.remainingPages != null ? formatPages(activity.rework.remainingPages) : 'Not set'}</strong>
                        <small>{activity.rework?.hasWeeklyEstimate ? 'Latest weekly estimate' : 'No weekly estimate yet'}</small>
                      </article>
                      <article className="overview-metric">
                        <span>Unfinished rework</span>
                        <strong>{activity.rework?.outstandingReworkPages == null ? 'Not reported' : formatPages(activity.rework.outstandingReworkPages)}</strong>
                        <small>Kept separate from first-time pages</small>
                      </article>
                      <article className="overview-metric">
                        <span>Total remaining</span>
                        <strong>{activity.rework?.totalRemainingPages == null || (!activity.rework.hasWeeklyEstimate && !hasOutstandingRework) ? 'Not set' : formatPages(activity.rework.totalRemainingPages)}</strong>
                        <small>Remaining plus unfinished rework</small>
                      </article>
                    </div>

                    <NotReportedRow items={missingItems} />

                  </div>
                )}
              </>
            )}

            {section === 'daily' && (
              <div className="activity-section-stack">
                {hasPendingCorrection && (
                  <section className="next-step-panel next-step-panel--correction" aria-labelledby="daily-correction-title">
                    <div className="section-heading">
                      <div>
                        <h2 id="daily-correction-title">Corrections requested</h2>
                        <p>{latestCorrectionReview?.feedback ?? 'The Chief Editor returned this version. Review the feedback and record any rework pages.'}</p>
                      </div>
                      <Link className="button button--secondary" to={sectionLink('versions')}>Open correction</Link>
                    </div>
                  </section>
                )}
                {activity.permissions?.canEditWorkRecords ? (
                  <div className="activity-workspace-card activity-workspace-card--entry" id="daily-entry">
                    <section className="work-record-panel" aria-labelledby="record-form-title">
                      <div className="section-heading">
                        <div>
                          <h2 id="record-form-title">{editingRecord ? 'Edit daily record' : 'Record daily work'}</h2>
                          <p>
                            {editingRecord
                              ? `You are editing ${formatDate(editingRecord.recordDate)}. The date stays locked; change the pages or hours only.`
                              : isFinalCorrection
                                ? 'Record rework pages and the time spent. Rework does not add first-time translated pages.'
                                : 'Log the pages you translated on this date. You can choose a past date.'}
                          </p>
                        </div>
                        {editingRecord && (
                          <button className="button button--secondary" disabled={isSaving} type="button" onClick={startNewRecord}>
                            <Plus size={17} aria-hidden="true" />
                            New date
                          </button>
                        )}
                      </div>

                      <form className="work-record-form" noValidate onSubmit={(event) => void handleRecordSubmit(event)}>
                        <div className="field-group">
                          <label htmlFor="record-date">Record date</label>
                          {editingRecord ? (
                            <input className="readonly-field" id="record-date" readOnly type="text" value={formatDate(recordDate)} />
                          ) : (
                            <input
                              aria-describedby={fieldErrors.recordDate ? 'record-date-error' : undefined}
                              aria-invalid={fieldErrors.recordDate ? 'true' : 'false'}
                              disabled={isSaving}
                              id="record-date"
                              max={latestAllowedDate}
                              onChange={(event) => {
                                const nextDate = event.target.value
                                const existingRecord = workRecords.find((record) => record.recordDate === nextDate)
                                if (existingRecord) {
                                  fillFormFromRecord(existingRecord)
                                } else {
                                  setRecordDate(nextDate)
                                  setEditingRecordId(null)
                                  clearFieldError('recordDate')
                                }
                              }}
                              type="date"
                              value={recordDate}
                            />
                          )}
                          {fieldErrors.recordDate && <p className="field-error" id="record-date-error">{fieldErrors.recordDate}</p>}
                          {!editingRecord && <p className="field-hint">Example date: 2026-12-31 (year-month-day).</p>}
                        </div>

                        {!isFinalCorrection && (
                          <div className="field-group">
                            <label htmlFor="translated-volume">Translated pages</label>
                            <input
                              aria-describedby={fieldErrors.translatedVolume ? 'translated-volume-error' : undefined}
                              aria-invalid={fieldErrors.translatedVolume ? 'true' : 'false'}
                              disabled={isSaving}
                              id="translated-volume"
                              inputMode="decimal"
                              onChange={(event) => {
                                setTranslatedVolume(event.target.value)
                                clearFieldError('translatedVolume')
                              }}
                              placeholder="0.00"
                              type="text"
                              value={translatedVolume}
                            />
                            {fieldErrors.translatedVolume && (
                              <p className="field-error" id="translated-volume-error">{fieldErrors.translatedVolume}</p>
                            )}
                          </div>
                        )}

                        {(activity.permissions.hasOutstandingRework || isFinalCorrection) && (
                          <div className="field-group">
                            <label htmlFor="rework-pages">Pages reworked</label>
                            <input
                              aria-describedby={fieldErrors.reworkPages ? 'rework-pages-error' : 'rework-pages-hint'}
                              aria-invalid={fieldErrors.reworkPages ? 'true' : 'false'}
                              disabled={isSaving}
                              id="rework-pages"
                              inputMode="decimal"
                              onChange={(event) => {
                                setReworkPages(event.target.value)
                                clearFieldError('reworkPages')
                              }}
                              placeholder="0"
                              type="text"
                              value={reworkPages}
                            />
                            <p className="field-hint" id="rework-pages-hint">Decreases unfinished rework only; hours below still count as working time.</p>
                            {fieldErrors.reworkPages && <p className="field-error" id="rework-pages-error">{fieldErrors.reworkPages}</p>}
                          </div>
                        )}

                        <div className="field-group">
                          <label htmlFor="work-hours">Hours (optional)</label>
                          <input
                            aria-describedby={fieldErrors.workHours ? 'work-hours-error' : undefined}
                            aria-invalid={fieldErrors.workHours ? 'true' : 'false'}
                            disabled={isSaving}
                            id="work-hours"
                            inputMode="numeric"
                            onChange={(event) => { setWorkHours(event.target.value); clearFieldError('workHours') }}
                            placeholder="0"
                            type="text"
                            value={workHours}
                          />
                          {fieldErrors.workHours && <p className="field-error" id="work-hours-error">{fieldErrors.workHours}</p>}
                        </div>

                        <div className="field-group">
                          <label htmlFor="work-minutes">Minutes</label>
                          <input
                            aria-describedby={fieldErrors.workMinutes ? 'work-minutes-error' : undefined}
                            aria-invalid={fieldErrors.workMinutes ? 'true' : 'false'}
                            disabled={isSaving}
                            id="work-minutes"
                            inputMode="numeric"
                            onChange={(event) => { setWorkMinutes(event.target.value); clearFieldError('workMinutes') }}
                            placeholder="0"
                            type="text"
                            value={workMinutes}
                          />
                          {fieldErrors.workMinutes && <p className="field-error" id="work-minutes-error">{fieldErrors.workMinutes}</p>}
                        </div>

                        <button aria-busy={isSaving} className="button button--primary" data-primary-action="true" disabled={isSaving} type="submit">
                          <Save size={17} aria-hidden="true" />
                          {isSaving ? 'Saving…' : editingRecord ? 'Update record' : 'Save record'}
                        </button>
                      </form>

                      {formError && <p className="form-alert" role="alert">{formError}</p>}
                      {formSuccess && <p aria-live="polite" className="form-success" role="status">{formSuccess}</p>}
                    </section>
                  </div>
                ) : (
                  <NoDataPanel
                    title="Daily record is read-only"
                    action={<Link className="button button--secondary" to={sectionLink('versions')}>Open versions</Link>}
                  >
                    <p>{activity.responsible
                      ? 'Records are locked while the activity is finished or under checking.'
                      : 'Only the responsible translator can record daily work for this activity.'}</p>
                  </NoDataPanel>
                )}

                <section className="record-section activity-section-card" aria-labelledby="history-title" id="daily-history">
                  <div className="history-disclosure">
                    <div>
                      <h2 id="history-title">Daily history</h2>
                      <p>{workRecords.length} {workRecords.length === 1 ? 'record' : 'records'} · {activity.responsible ? 'Responsible' : 'Assisting'} translator</p>
                    </div>
                    <button
                      aria-controls="daily-history-content"
                      aria-expanded={isHistoryOpen}
                      className="button button--secondary history-disclosure__toggle"
                      onClick={() => setIsHistoryOpen((open) => !open)}
                      type="button"
                    >
                      {isHistoryOpen ? 'Hide history' : 'Show history'}
                      <ChevronDown aria-hidden="true" className={isHistoryOpen ? 'history-disclosure__chevron history-disclosure__chevron--open' : 'history-disclosure__chevron'} size={17} />
                    </button>
                  </div>

                  <div className="history-content" hidden={!isHistoryOpen} id="daily-history-content">
                    <div aria-label="Filter daily history by date" className="history-toolbar" role="group">
                      <div className="field-group">
                        <label htmlFor="history-from">From date</label>
                        <input aria-invalid={isHistoryRangeInvalid} id="history-from" onChange={(event) => setHistoryFrom(event.target.value)} type="date" value={historyFrom} />
                      </div>
                      <div className="field-group">
                        <label htmlFor="history-to">To date</label>
                        <input aria-invalid={isHistoryRangeInvalid} id="history-to" onChange={(event) => setHistoryTo(event.target.value)} type="date" value={historyTo} />
                      </div>
                      <button className="button button--ghost button--compact" disabled={!historyFrom && !historyTo} onClick={() => { setHistoryFrom(''); setHistoryTo('') }} type="button">Clear dates</button>
                    </div>
                    {isHistoryRangeInvalid ? (
                      <p className="history-range-error" role="alert">The start date must be on or before the end date.</p>
                    ) : visibleWorkRecords.length === 0 ? (
                      <div className="empty-state empty-state--compact">
                        <h3>{workRecords.length === 0 ? 'No daily records yet' : 'No records in this period'}</h3>
                        <p>{workRecords.length === 0 ? 'Recorded pages will appear here.' : 'Choose a wider date range or clear the dates.'}</p>
                      </div>
                    ) : (
                      <div className="record-table-wrapper">
                        <table className="record-table">
                          <thead>
                            <tr>
                              <th scope="col">Date</th>
                              <th scope="col">Translated pages</th>
                              <th scope="col">Rework pages</th>
                              <th scope="col">Work hours</th>
                              <th scope="col"><span className="sr-only">Actions</span></th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleWorkRecords.map((record) => (
                              <tr className={recordMatches(record, editingRecordId) ? 'record-table__row--selected' : undefined} key={record.id}>
                                <td data-label="Date">{formatDate(record.recordDate)}</td>
                                <td data-label="Pages">{formatVolume(record.translatedVolume)}</td>
                                <td data-label="Rework">{(toNumberOrNull(record.reworkPages) ?? 0) > 0 ? formatVolume(record.reworkPages) : '—'}</td>
                                <td data-label="Work time">{formatWorkHours(record.workHours)}</td>
                                <td>
                                  {(activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS') && <button
                                    className="button button--ghost button--compact"
                                    disabled={isSaving || editRequests.some((request) => request.workRecordId === record.id && request.status === 'PENDING')}
                                    type="button"
                                    onClick={() => {
                                      const approved = editRequests.find((request) => request.workRecordId === record.id && request.status === 'APPROVED')
                                      if (approved) {
                                        fillFormFromRecord(record)
                                        document.getElementById('daily-entry')?.scrollIntoView?.({ block: 'start' })
                                      } else { setRequestedRecordId(record.id); setRequestReason(''); setRequestError(null) }
                                    }}
                                  >
                                    <Pencil size={16} aria-hidden="true" />
                                    {editRequests.some((request) => request.workRecordId === record.id && request.status === 'PENDING')
                                      ? 'Request pending' : editRequests.some((request) => request.workRecordId === record.id && request.status === 'APPROVED')
                                        ? 'Edit once' : 'Request edit'}
                                  </button>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {section === 'estimate' && (
              <div className="activity-section-stack">
                <section className="activity-section-card" aria-labelledby="estimate-title" id="weekly-estimate">
                  <div className="section-heading">
                    <div>
                      <h2 id="estimate-title">Weekly remaining estimate</h2>
                      <p>{activity.currentWeek
                        ? `${formatDate(activity.currentWeek.startDate)} – ${formatDate(activity.currentWeek.endDate)}`
                        : 'Current week'}</p>
                    </div>
                    <strong>{isEstimateHistoryOnly ? '' : activity.currentWeekEstimate
                      ? `${formatPages(activity.currentWeekEstimate.remainingTextVolume)} left`
                      : 'No estimate yet'}</strong>
                  </div>
                  {activity.permissions?.canEditWeeklyEstimate ? (
                    <form className="estimate-form" noValidate onSubmit={(event) => void handleEstimateSubmit(event)}>
                      <div className="field-group">
                        <label htmlFor="remaining-volume">Remaining pages</label>
                        <input
                          aria-describedby={estimateError ? 'estimate-error' : undefined}
                          aria-invalid={estimateError ? 'true' : 'false'}
                          disabled={isEstimateSaving}
                          id="remaining-volume"
                          inputMode="decimal"
                          onChange={(event) => { setEstimateValue(event.target.value); setEstimateError(null); setEstimateSuccess(null) }}
                          placeholder="0.00"
                          type="text"
                          value={estimateValue}
                        />
                      </div>
                      <button className="button button--primary" data-primary-action="true" disabled={isEstimateSaving} type="submit">
                        <Save size={17} aria-hidden="true" />
                        {isEstimateSaving ? 'Saving…' : 'Save estimate'}
                      </button>
                    </form>
                  ) : (
                    <p className="estimate-panel__note">{activity.responsible
                      ? activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS'
                        ? 'This estimate is read-only while the version is with the Chief Editor.'
                        : ''
                      : 'Only the responsible translator can update this estimate.'}</p>
                  )}
                  {estimateError && <p className="form-alert" id="estimate-error" role="alert">{estimateError}</p>}
                  {estimateSuccess && <p aria-live="polite" className="form-success" role="status">{estimateSuccess}</p>}
                  {activity.currentWeekEstimate && (
                    <p className="estimate-panel__note">
                      Latest estimate updated {formatDateTimeInAlmaty(activity.currentWeekEstimate.updatedAt)} (Almaty).
                    </p>
                  )}

                  <div className="estimate-history">
                    <h3>Weekly estimate history</h3>
                    {(activity.weeklyEstimates ?? []).length === 0 ? (
                      <NoDataPanel title="No weekly estimates yet">
                        <p>The first saved estimate will appear here. Missing weeks are gaps, never zero.</p>
                      </NoDataPanel>
                    ) : (
                      <ul className="estimate-history__list">
                        {(activity.weeklyEstimates ?? []).map((estimate) => (
                          <li key={estimate.id}>
                            <span>{formatWeekRange(estimate.weekStartDate)} · Updated {formatDateTimeInAlmaty(estimate.updatedAt)}</span>
                            <strong>{formatPages(estimate.remainingTextVolume)}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              </div>
            )}

            {section === 'versions' && (
              <div className="activity-section-stack">
                {activity.permissions?.canFinish && (
                  <section className="next-step-panel next-step-panel--ready lifecycle-panel" aria-labelledby="finish-title">
                    <div className="section-heading">
                      <div>
                        <h2 id="finish-title">Translation ready to finish</h2>
                        <p>You reported 0 pages remaining. Finish when all translation work is recorded.</p>
                      </div>
                      {!isFinishConfirming && (
                        <button className="button button--primary" disabled={isLifecycleSaving} onClick={() => setIsFinishConfirming(true)} type="button">
                          Finish translation
                        </button>
                      )}
                    </div>
                    {isFinishConfirming && (
                      <div className="lifecycle-panel__confirmation" role="group" aria-label="Confirm finish activity">
                        <p>Finishing locks daily records and weekly estimates. You can then submit the activity for checking.</p>
                        <div className="lifecycle-panel__actions">
                          <button className="button button--primary" disabled={isLifecycleSaving} onClick={() => void handleFinish()} type="button">
                            {isLifecycleSaving ? 'Finishing…' : 'Confirm finish'}
                          </button>
                          <button className="button button--secondary" disabled={isLifecycleSaving} onClick={() => setIsFinishConfirming(false)} type="button">Cancel</button>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {(activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS') && activity.responsible
                  && activity.permissions?.canSubmitWeeklyVersion && !hasPendingCorrection && (
                  <section className="next-step-panel next-step-panel--weekly lifecycle-panel" aria-labelledby="weekly-submit-title" id="weekly-submit">
                    <div className="section-heading document-step-heading">
                      <div>
                        <h2 id="weekly-submit-title">This week's version</h2>
                        <p>Send the current PDF or DOCX for checking without finishing. Daily work stays open; you can keep recording pages until the final version.</p>
                      </div>
                      <form className="document-upload-form weekly-send-form" onSubmit={(event) => void handleDocumentSubmit(event, 'weekly')}>
                        <div className="field-group">
                          <label htmlFor="weekly-send-estimate">1. Weekly estimate · pages remaining</label>
                          <input id="weekly-send-estimate" inputMode="decimal" onChange={(event) => { setEstimateValue(event.target.value); setLifecycleError(null) }} placeholder="e.g. 12" value={estimateValue} />
                        </div>
                        <div className="field-group">
                          <label htmlFor="weekly-translation-document">2. Weekly translation document · PDF or DOCX, up to 10 MiB</label>
                          <div className="document-file-picker">
                            <input
                              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                              className="sr-only"
                              disabled={isLifecycleSaving}
                              id="weekly-translation-document"
                              onChange={(event) => { setWeeklyFile(event.target.files?.[0] ?? null); setLifecycleError(null) }}
                              type="file"
                            />
                            <label className="button button--secondary" htmlFor="weekly-translation-document">Choose file</label>
                            <span className="document-file-picker__name">{weeklyFile?.name ?? 'No file selected'}</span>
                          </div>
                        </div>
                        <button className="button button--primary" disabled={isLifecycleSaving} type="submit">
                          <FileUp aria-hidden="true" size={17} />
                          {isLifecycleSaving ? 'Sending…' : '3. Save estimate and send version'}
                        </button>
                      </form>
                    </div>
                  </section>
                )}

                {(activity.status === 'ASSIGNED' || activity.status === 'IN_PROGRESS') && latestReview && latestReview.result == null && (
                  <section className="next-step-panel lifecycle-panel next-step-panel--checking" aria-labelledby="weekly-checking-title">
                    <div className="section-heading">
                      <div>
                        <h2 id="weekly-checking-title">Weekly version under checking</h2>
                        <p>Cycle {latestReview.cycleNumber} was submitted {formatDateTimeInAlmaty(latestReview.submittedAt)}. Keep recording daily work; the activity stays open.</p>
                      </div>
                      {latestReview.document?.annotatedDownloadUrl && (latestReview.annotationCount ?? 0) > 0 && (
                        <button className="button button--secondary" onClick={() => setMarkedReview(latestReview)} type="button">
                          <Eye size={17} aria-hidden="true" /> View marks
                        </button>
                      )}
                    </div>
                  </section>
                )}

                {activity.status === 'FINISHED' && activity.responsible && (
                  <section className={`next-step-panel lifecycle-panel${activity.permissions?.canSubmitForChecking ? ' next-step-panel--ready' : ' next-step-panel--blocked'}`} aria-labelledby="submit-title">
                    <div className="section-heading document-step-heading">
                      <div>
                        <h2 id="submit-title">{activity.permissions?.canSubmitForChecking ? 'Ready for checking' : 'Waiting for Chief Editor assignment'}</h2>
                        <p>{activity.permissions?.canSubmitForChecking
                          ? 'Records are locked. Upload the final PDF or DOCX for the responsible Chief Editor.'
                          : 'A Project Manager must assign a responsible Chief Editor before this activity can be submitted.'}</p>
                      </div>
                      {activity.permissions?.canSubmitForChecking ? (
                        <form className="document-upload-form" onSubmit={(event) => void handleDocumentSubmit(event, 'submit')}>
                          <div className="field-group">
                            <label htmlFor="translation-document">Translation document</label>
                            <div className="document-file-picker">
                              <input
                                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                className="sr-only"
                                disabled={isLifecycleSaving}
                                id="translation-document"
                                onChange={(event) => { setSubmissionFile(event.target.files?.[0] ?? null); setLifecycleError(null) }}
                                type="file"
                              />
                              <label className="button button--secondary" htmlFor="translation-document">Choose file</label>
                              <span className="document-file-picker__name">{submissionFile?.name ?? 'No file selected'}</span>
                            </div>
                          </div>
                          <button className="button button--primary" disabled={isLifecycleSaving} type="submit">
                            <FileUp aria-hidden="true" size={17} />
                            {isLifecycleSaving ? 'Submitting…' : 'Submit for checking'}
                          </button>
                        </form>
                      ) : (
                        <button className="button button--secondary" disabled type="button">Submit unavailable</button>
                      )}
                    </div>
                  </section>
                )}

                {hasPendingCorrection && activity.responsible && (
                  <section className="next-step-panel next-step-panel--correction lifecycle-panel correction-panel" aria-labelledby="correction-title" id="correction">
                    <div className="correction-panel__copy">
                      <div>
                        <h2 id="correction-title">Corrections requested</h2>
                        <p>
                          {latestCorrectionReview?.kind === 'WEEKLY' ? 'Weekly version' : 'Final version'} · Cycle {latestCorrectionReview?.cycleNumber}.
                          Review the marks, correct the document, record rework pages, then upload the new version.
                        </p>
                      </div>
                      {latestCorrectionReview?.feedback ? (
                        <blockquote>{latestCorrectionReview.feedback}</blockquote>
                      ) : reviewsError ? (
                        <p className="form-alert" role="alert">{reviewsError}</p>
                      ) : (
                        <p className="estimate-panel__note">Loading correction feedback…</p>
                      )}
                      <div className="correction-panel__meta">
                        {latestCorrectionReview?.correctionPages != null && (
                          <span>{latestCorrectionReview.correctionPageNumbers?.length
                            ? `Pages ${latestCorrectionReview.correctionPageNumbers.join(', ')} to redo`
                            : `${latestCorrectionReview.correctionPages} pages to redo`}</span>
                        )}
                        <span>{activity.rework?.outstandingReworkPages == null ? 'Unfinished rework not reported' : `${formatPages(activity.rework.outstandingReworkPages)} still unfinished`}</span>
                      </div>
                      <div className="correction-panel__actions">
                        {(latestCorrectionReview?.annotationCount ?? 0) > 0 && latestCorrectionReview?.document && (
                          <button className="button button--secondary button--compact" onClick={() => setMarkedReview(latestCorrectionReview)} type="button">
                            <Highlighter aria-hidden="true" size={15} /> Open marks ({latestCorrectionReview?.annotationCount ?? 0})
                          </button>
                        )}
                        {latestCorrectionReview?.document && (
                          <a aria-label={`Download ${latestCorrectionReview.document.originalName}`} className="button button--secondary button--compact correction-panel__download" href={latestCorrectionReview.document.downloadUrl}>
                            <Download aria-hidden="true" size={15} /> Download reviewed file
                          </a>
                        )}
                      </div>
                    </div>
                    <form className="document-upload-form document-upload-form--correction" onSubmit={(event) => void handleDocumentSubmit(event, 'resubmit')}>
                      <div className="field-group">
                        <label htmlFor="corrected-translation-document">Corrected translation document</label>
                        <div className="document-file-picker">
                          <input
                            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            className="sr-only"
                            disabled={isLifecycleSaving}
                            id="corrected-translation-document"
                            onChange={(event) => { setCorrectedFile(event.target.files?.[0] ?? null); setLifecycleError(null) }}
                            type="file"
                          />
                          <label className="button button--secondary" htmlFor="corrected-translation-document">Choose file</label>
                          <span className="document-file-picker__name">{correctedFile?.name ?? 'No file selected'}</span>
                        </div>
                      </div>
                      <button className="button button--primary" disabled={isLifecycleSaving || isReviewsLoading} type="submit">
                        <FileUp aria-hidden="true" size={17} />
                        {isLifecycleSaving ? 'Uploading…' : 'Upload corrected file'}
                      </button>
                    </form>
                  </section>
                )}

                {activity.status === 'UNDER_CHECKING' && (
                  <section className="next-step-panel lifecycle-panel" aria-labelledby="under-checking-title">
                    <div className="section-heading">
                      <div>
                        <h2 id="under-checking-title">Under checking</h2>
                        <p>The activity is with the Chief Editor. Daily records and estimates are read-only.</p>
                        {latestReview?.expectedCheckingHours != null && <p>Estimated checking time: {formatCheckingTime(latestReview.expectedCheckingHours)}</p>}
                      </div>
                    </div>
                  </section>
                )}

                {lifecycleError && <p className="form-alert" role="alert">{lifecycleError}</p>}
                {lifecycleSuccess && <p aria-live="polite" className="form-success" role="status">{lifecycleSuccess}</p>}

                {!hasVersionPanels && reviews.length === 0 && !isReviewsLoading && (
                  <NoDataPanel title="No versions yet">
                    <p>Weekly and final versions will appear here after you send them for checking.</p>
                  </NoDataPanel>
                )}

                {activity.responsible
                  && (reviews.length > 0 || isReviewsLoading || reviewsError != null
                    || activity.status === 'UNDER_CHECKING'
                    || activity.status === 'CORRECTION_REQUIRED'
                    || activity.status === 'COMPLETED') && (
                  <TranslatorReviewHistory
                    actionError={attachmentError}
                    attachingReviewId={attachingReviewId}
                    canAttachLegacy={activity.status === 'UNDER_CHECKING'}
                    error={reviewsError}
                    isLoading={isReviewsLoading}
                    isOpen={isReviewHistoryOpen}
                    onAttach={handleLegacyAttachment}
                    onOpenMarkedDocument={(review) => setMarkedReview(review)}
                    onRetry={() => void loadReviews(activity.id)}
                    onToggle={() => setIsReviewHistoryOpen((open) => !open)}
                    reviews={reviews}
                  />
                )}
              </div>
            )}
          </>
        )}

        {pendingSave && (
          <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving && !isEstimateSaving) setPendingSave(null) }}>
            <section aria-modal="true" aria-labelledby="confirm-save-title" className="notification-dialog" role="dialog">
              <header>
                <h2 id="confirm-save-title">{pendingSave.kind === 'record'
                  ? pendingSave.recordToUpdate ? 'Update this daily record?' : 'Save this daily record?'
                  : 'Save this weekly estimate?'}</h2>
                <button aria-label="Cancel save" disabled={isSaving || isEstimateSaving} onClick={() => setPendingSave(null)} type="button">×</button>
              </header>
              {pendingSave.kind === 'record' ? (
                <>
                  <p>{activity?.activityNumber} · {activity?.activityName}</p>
                  <p className="edit-request-context">
                    {formatPages(pendingSave.translatedVolume)} translated
                    {pendingSave.reworkPages != null ? ` · ${formatPages(pendingSave.reworkPages)} rework` : ''}
                    {' · '}{formatWorkHours(pendingSave.workHours)}
                    {' · '}{formatDate(pendingSave.date)}
                  </p>
                  <p className="field-hint">Confirmation is required before a daily record is written. The Activity list opens after saving.</p>
                </>
              ) : (
                <>
                  <p>{activity?.activityNumber} · {activity?.activityName}</p>
                  <p className="edit-request-context">{formatPages(pendingSave.value)} remaining this week</p>
                  <p className="field-hint">{pendingSave.value === 0
                    ? 'Saving zero makes Finish available. It does not finish the Activity until you confirm Finish.'
                    : 'The earlier estimate remains in history. The Activity list opens after saving.'}</p>
                </>
              )}
              <div className="notification-dialog__actions">
                <button className="button button--secondary" disabled={isSaving || isEstimateSaving} onClick={() => setPendingSave(null)} type="button">Cancel</button>
                <button className="button button--primary" aria-busy={isSaving || isEstimateSaving} disabled={isSaving || isEstimateSaving} onClick={confirmPendingSave} type="button">
                  {isSaving || isEstimateSaving ? 'Saving…' : 'Confirm save'}
                </button>
              </div>
            </section>
          </div>
        )}

        {requestedRecordId != null && (
          <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRequestedRecordId(null) }}>
            <section aria-modal="true" aria-labelledby="edit-request-title" className="notification-dialog" role="dialog">
              <header><h2 id="edit-request-title">Request a record edit</h2><button aria-label="Close request" onClick={() => setRequestedRecordId(null)} type="button">×</button></header>
              <p>Your Project Manager must approve one edit before this record can change.</p>
              {requestedRecord && <p className="edit-request-context">{formatDate(requestedRecord.recordDate)} · {formatPages(requestedRecord.translatedVolume)} translated · {formatWorkHours(requestedRecord.workHours)} logged</p>}
              <form onSubmit={(event) => void sendEditRequest(event)}>
                <div className="field-group"><label htmlFor="edit-request-reason">Reason</label>
                  <textarea id="edit-request-reason" maxLength={1000} onChange={(event) => setRequestReason(event.target.value)} required value={requestReason} /></div>
                {requestError && <p className="field-error" role="alert">{requestError}</p>}
                <div className="notification-dialog__actions">
                  <button className="button button--secondary" onClick={() => setRequestedRecordId(null)} type="button">Cancel</button>
                  <button className="button button--primary" disabled={requestSaving} type="submit">{requestSaving ? 'Sending…' : 'Send request'}</button>
                </div>
              </form>
            </section>
          </div>
        )}
      </PageTemplate>
      {markedReview && (
        <ReviewMarkedDocumentDialog onClose={() => setMarkedReview(null)} review={markedReview} />
      )}
    </WorkspaceLayout>
  )
}
