import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  Download,
  FileText,
  Highlighter,
  Pencil,
  RefreshCw,
  RotateCcw,
  Square,
  Strikethrough,
  Trash2,
  X,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutationFeedback } from '../components/Feedback'
import { useUnsavedChanges } from '../components/UnsavedChanges'
import { PageTemplate } from '../components/PageTemplate'
import { PdfReviewViewer } from '../components/PdfReviewViewer'
import { WorkspaceLayout } from '../components/WorkspaceLayout'
import { chiefEditorNavigation } from '../components/ChiefEditorNavigation'
import { formatCheckingTime, formatDate, formatDateTimeInAlmaty, formatPages, toNumberOrNull } from '../lib/activity-format'
import { ApiError, chiefEditorApi, reminderApi } from '../lib/api'
import { parseCorrectionPages } from '../lib/correction-pages'
import type { AnnotationKind, AssignedProject, ChiefEditorReview, ReviewAnnotation, ReviewResult, ReviewWorkload } from '../types/review'

const resultLabels: Record<ReviewResult, string> = {
  APPROVED: 'Approved',
  CORRECTION_REQUESTED: 'Returned for correction',
}

const kindLabels = {
  WEEKLY: 'Weekly version',
  FINAL: 'Final version',
}

const kindIcons: Record<AnnotationKind, typeof Highlighter> = {
  HIGHLIGHT: Highlighter,
  STRIKETHROUGH: Strikethrough,
  RECT: Square,
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function documentKind(contentType: string) {
  return contentType === 'application/pdf' ? 'PDF document' : 'DOCX document'
}

function errorMessage(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught.message : fallback
}

export function ChiefEditorReviewDetailPage() {
  const navigate = useNavigate()
  const { reviewId: reviewIdParam } = useParams()
  const reviewId = Number(reviewIdParam)
  const { notify, flash } = useMutationFeedback()
  const [review, setReview] = useState<ChiefEditorReview | null>(null)
  const [projects, setProjects] = useState<AssignedProject[]>([])
  const [workload, setWorkload] = useState<ReviewWorkload | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [feedback, setFeedback] = useState('')
  const [correctionPages, setCorrectionPages] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSavingTime, setIsSavingTime] = useState(false)
  const [decisionInProgress, setDecisionInProgress] = useState<ReviewResult | null>(null)
  const [pendingDecision, setPendingDecision] = useState<ReviewResult | null>(null)
  const decisionTrigger = useRef<HTMLElement | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [timeError, setTimeError] = useState<string | null>(null)
  const [decisionError, setDecisionError] = useState<string | null>(null)
  const [timeSaved, setTimeSaved] = useState(false)
  const [activeAnnotationId, setActiveAnnotationId] = useState<number | null>(null)
  const [editingAnnotation, setEditingAnnotation] = useState<ReviewAnnotation | null>(null)
  const [editComment, setEditComment] = useState('')
  const [editReplacement, setEditReplacement] = useState('')
  const [annotationError, setAnnotationError] = useState<string | null>(null)
  const [deleteCandidateId, setDeleteCandidateId] = useState<number | null>(null)
  const [skipDeleteConfirm, setSkipDeleteConfirm] = useState(() => localStorage.getItem('easylang:skip-mark-delete-confirm') === 'true')
  const [rememberSkipDelete, setRememberSkipDelete] = useState(false)
  const [showCycles, setShowCycles] = useState(false)
  const savedDraft = useRef({ hours: '', minutes: '', feedback: '', correctionPages: '' })

  const loadReview = useCallback(async () => {
    if (!Number.isSafeInteger(reviewId) || reviewId <= 0) {
      setLoadError('This review address is invalid.')
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setLoadError(null)
    try {
      const loaded = await chiefEditorApi.getReview(reviewId)
      setReview(loaded)
      void reminderApi.markReviewSeen(reviewId).catch(() => {})
      const totalMinutes = loaded.expectedCheckingHours == null ? null : Math.round(Number(loaded.expectedCheckingHours) * 60)
      const loadedHours = totalMinutes == null ? '' : String(Math.floor(totalMinutes / 60))
      const loadedMinutes = totalMinutes == null ? '' : String(totalMinutes % 60)
      const loadedFeedback = loaded.feedback ?? ''
      const loadedPages = loaded.correctionPageNumbers?.length ? loaded.correctionPageNumbers.join(', ') : ''
      setHours(loadedHours)
      setMinutes(loadedMinutes)
      setFeedback(loadedFeedback)
      setCorrectionPages(loadedPages)
      savedDraft.current = {
        hours: loadedHours,
        minutes: loadedMinutes,
        feedback: loadedFeedback,
        correctionPages: loadedPages,
      }
    } catch (caught) {
      setLoadError(errorMessage(caught, 'This review could not be loaded. Check the API connection and try again.'))
    } finally {
      setIsLoading(false)
    }
  }, [reviewId])

  useEffect(() => {
    void loadReview()
  }, [loadReview])

  useEffect(() => {
    void chiefEditorApi.projects().then((result) => setProjects(result.projects)).catch(() => {})
    void chiefEditorApi.workload().then(setWorkload).catch(() => {})
  }, [])

  useEffect(() => {
    if (activeAnnotationId == null) return
    document.querySelector('.annotation-item--active')?.scrollIntoView?.({ block: 'nearest' })
  }, [activeAnnotationId])

  useEffect(() => {
    if (!sheetOpen) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setSheetOpen(false) }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [sheetOpen])

  const saveExpectedTime = async (event: FormEvent) => {
    event.preventDefault()
    const hourCount = Number(hours || 0)
    const minuteCount = Number(minutes || 0)
    const totalMinutes = hourCount * 60 + minuteCount
    if (!/^\d{0,4}$/.test(hours) || !/^\d{0,2}$/.test(minutes)
      || !Number.isInteger(hourCount) || !Number.isInteger(minuteCount)
      || minuteCount > 59 || totalMinutes < 1 || totalMinutes > 60000) {
      setTimeError('Enter 1 minute to 1000 hours. Minutes must be between 0 and 59.')
      setTimeSaved(false)
      return
    }
    setIsSavingTime(true)
    setTimeError(null)
    setTimeSaved(false)
    const previousHours = toNumberOrNull(review?.expectedCheckingHours)
    try {
      const value = Math.round(totalMinutes / 60 * 100) / 100
      const updated = await chiefEditorApi.updateExpectedTime(reviewId, value)
      setReview(updated)
      const savedMinutes = Math.round(Number(updated.expectedCheckingHours ?? value) * 60)
      const nextHours = String(Math.floor(savedMinutes / 60))
      const nextMinutes = String(savedMinutes % 60)
      setHours(nextHours)
      setMinutes(nextMinutes)
      savedDraft.current = { ...savedDraft.current, hours: nextHours, minutes: nextMinutes }
      setTimeSaved(true)
      notify({
        message: `Checking time saved · ${updated.activityNumber} · ${formatCheckingTime(value)}`,
        tone: 'success',
        undo: previousHours == null ? undefined : {
          mode: 'inverse',
          run: async () => {
            await chiefEditorApi.updateExpectedTime(reviewId, previousHours)
            await loadReview()
          },
          revertedMessage: `Checking time restored to ${formatCheckingTime(previousHours)}`,
        },
      })
      flash('expected-time-panel', 'Updated')
    } catch (caught) {
      setTimeError(errorMessage(caught, 'Expected time could not be saved.'))
    } finally {
      setIsSavingTime(false)
    }
  }

  const prepareDecision = (result: ReviewResult) => {
    if (result === 'CORRECTION_REQUESTED') {
      if (!feedback.trim()) {
        setDecisionError('Enter feedback before returning the version.')
        document.getElementById('review-feedback')?.focus()
        return
      }
      if (!parseCorrectionPages(correctionPages)) {
        setDecisionError('Enter page numbers such as 1, 2, 5–7.')
        document.getElementById('correction-pages')?.focus()
        return
      }
    }
    setDecisionError(null)
    setSheetOpen(false)
    decisionTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPendingDecision(result)
  }

  const cancelDecision = () => {
    setPendingDecision(null)
    window.requestAnimationFrame(() => decisionTrigger.current?.focus())
  }

  const decide = async (result: ReviewResult) => {
    if (!review || review.result != null) return
    setPendingDecision(null)
    setDecisionInProgress(result)
    try {
      const updated = await chiefEditorApi.decide(
        reviewId,
        result,
        feedback,
        result === 'CORRECTION_REQUESTED' ? parseCorrectionPages(correctionPages) : null,
      )
      setReview(updated)
      setFeedback(updated.feedback ?? '')
      setEditingAnnotation(null)
      navigate(`/chief-editor/queue?project=${updated.projectId}`, {
        replace: true,
        state: { decisionNotice: `${updated.activityNumber}: ${resultLabels[result].toLowerCase()}. The version is closed and removed from the open queue.` },
      })
    } catch (caught) {
      setDecisionError(errorMessage(caught, 'The review decision could not be recorded.'))
    } finally {
      setDecisionInProgress(null)
    }
  }

  const createAnnotation = async (payload: {
    pageNumber: number
    kind: AnnotationKind
    rects: { x: number; y: number; width: number; height: number }[]
    quotedText: string | null
    comment: string | null
    suggestedReplacement: string | null
  }) => {
    const created = await chiefEditorApi.createAnnotation(reviewId, payload)
    setReview((current) => current ? { ...current, annotations: [...current.annotations, created] } : current)
    setActiveAnnotationId(created.id)
    setAnnotationError(null)
    notify({ message: `Mark added · ${review?.activityNumber ?? 'Review'} · page ${created.pageNumber}`, tone: 'success' })
    flash(`annotation-${created.id}`, 'Added')
  }

  const startEditing = (annotation: ReviewAnnotation) => {
    setEditingAnnotation(annotation)
    setActiveAnnotationId(annotation.id)
    setEditComment(annotation.comment ?? '')
    setEditReplacement(annotation.suggestedReplacement ?? '')
    setAnnotationError(null)
  }

  const saveAnnotation = async (event: FormEvent) => {
    event.preventDefault()
    if (!editingAnnotation) return
    if (!editComment.trim() && !editReplacement.trim() && !editingAnnotation.quotedText) {
      setAnnotationError('Keep a comment, selected text, or suggested replacement.')
      return
    }
    const previous = editingAnnotation
    try {
      const updated = await chiefEditorApi.updateAnnotation(reviewId, editingAnnotation.id, {
        pageNumber: editingAnnotation.pageNumber,
        kind: editingAnnotation.kind,
        rects: editingAnnotation.rects,
        quotedText: editingAnnotation.quotedText ?? null,
        comment: editComment.trim() || null,
        suggestedReplacement: editReplacement.trim() || null,
      })
      setReview((current) => current
        ? { ...current, annotations: current.annotations.map((item) => item.id === updated.id ? updated : item) }
        : current)
      setEditingAnnotation(null)
      setAnnotationError(null)
      notify({
        message: `Mark updated · ${review?.activityNumber ?? 'Review'} · page ${updated.pageNumber}`,
        tone: 'success',
        undo: {
          mode: 'inverse',
          run: async () => {
            await chiefEditorApi.updateAnnotation(reviewId, previous.id, {
              pageNumber: previous.pageNumber,
              kind: previous.kind,
              rects: previous.rects,
              quotedText: previous.quotedText ?? null,
              comment: previous.comment ?? null,
              suggestedReplacement: previous.suggestedReplacement ?? null,
            })
            await loadReview()
          },
          revertedMessage: 'Mark change reverted',
        },
      })
      flash(`annotation-${updated.id}`, 'Updated')
    } catch (caught) {
      setAnnotationError(errorMessage(caught, 'The annotation could not be updated.'))
    }
  }

  const deleteAnnotation = async (annotationId: number) => {
    const annotation = review?.annotations.find((item) => item.id === annotationId)
    if (!annotation || !review) return
    setReview((current) => current
      ? { ...current, annotations: current.annotations.filter((item) => item.id !== annotationId) }
      : current)
    if (editingAnnotation?.id === annotationId) setEditingAnnotation(null)
    if (activeAnnotationId === annotationId) setActiveAnnotationId(null)
    setDeleteCandidateId(null)
    if (rememberSkipDelete) {
      localStorage.setItem('easylang:skip-mark-delete-confirm', 'true')
      setSkipDeleteConfirm(true)
    }
    setAnnotationError(null)
    notify({
      message: `Mark removed · ${review.activityNumber} · page ${annotation.pageNumber}`,
      tone: 'success',
      undo: {
        mode: 'deferred',
        commit: () => chiefEditorApi.deleteAnnotation(reviewId, annotationId),
        restore: () => {
          setReview((current) => current
            ? { ...current, annotations: [...current.annotations, annotation].sort((a, b) => a.id - b.id) }
            : current)
        },
        restoredMessage: `Mark restored · ${review.activityNumber} · page ${annotation.pageNumber}`,
      },
    })
  }

  const isOpen = review?.result == null
  const isPdf = review?.document?.contentType === 'application/pdf'
  const knownHours = toNumberOrNull(review?.expectedCheckingHours)
  const hasDraft = Boolean(
    hours !== savedDraft.current.hours
    || minutes !== savedDraft.current.minutes
    || feedback !== savedDraft.current.feedback
    || correctionPages !== savedDraft.current.correctionPages
    || (editingAnnotation && (editComment !== (editingAnnotation.comment ?? '') || editReplacement !== (editingAnnotation.suggestedReplacement ?? ''))),
  )
  useUnsavedChanges(hasDraft && !isSavingTime && !decisionInProgress)

  const totalAnnotations = review?.annotations.length ?? 0
  const annotationIndex = useMemo(() => {
    const map = new Map<number, number>()
    review?.annotations.forEach((annotation, index) => map.set(annotation.id, index + 1))
    return map
  }, [review?.annotations])

  return (
    <WorkspaceLayout navItems={chiefEditorNavigation(projects, workload)} role="CHIEF_EDITOR" title="Review detail">
      <PageTemplate
        actions={review?.document ? (
          <>
            <a className="button button--secondary" href={review.document.downloadUrl}>
              <Download size={17} aria-hidden="true" /> Download original
            </a>
            {review.document.annotatedDownloadUrl && totalAnnotations > 0 && (
              <a className="button button--secondary" href={review.document.annotatedDownloadUrl}>
                <Download size={17} aria-hidden="true" /> PDF with notes
              </a>
            )}
          </>
        ) : undefined}
        backLabel={review ? review.projectName : 'Review queue'}
        backTo={review ? `/chief-editor/queue?project=${review.projectId}` : '/chief-editor/queue'}
        breadcrumb={review ? [
          { label: 'Review queue', to: '/chief-editor/queue' },
          { label: review.projectName, to: `/chief-editor/queue?project=${review.projectId}` },
          { label: `${review.activityNumber} · Cycle ${review.cycleNumber}` },
        ] : [{ label: 'Review queue', to: '/chief-editor/queue' }]}
        description={review ? (
          <span className="page-description-line">
            <span className={`review-kind review-kind--${review.kind.toLowerCase()}`}>{kindLabels[review.kind]}</span>
            <span>Cycle {review.cycleNumber}</span>
            <span className={`review-result review-result--${review.result?.toLowerCase() ?? 'open'}`}>
              {review.result ? resultLabels[review.result] : 'Open review'}
            </span>
            <span>Submitted {formatDateTimeInAlmaty(review.submittedAt)}</span>
            {review.kind === 'WEEKLY' && review.weekStartDate ? <span>Week of {formatDate(review.weekStartDate)}</span> : null}
          </span>
        ) : undefined}
        title={review ? `${review.activityName} — Cycle ${review.cycleNumber}` : 'Review detail'}
      >
        {isLoading && (
          <section className="review-loading" aria-busy="true" aria-label="Loading review detail">
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--body" />
            <span className="skeleton skeleton--body" />
          </section>
        )}

        {!isLoading && loadError && (
          <section className="inline-error" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <div>
              <h2>Review unavailable</h2>
              <p>{loadError}</p>
            </div>
            <div className="inline-error__actions">
              <Link className="button button--secondary" to="/chief-editor/queue">Back to queue</Link>
              <button className="button button--secondary" type="button" onClick={() => void loadReview()}>
                <RefreshCw size={17} aria-hidden="true" /> Retry
              </button>
            </div>
          </section>
        )}

        {!isLoading && review && (
          <>
            {sheetOpen && <div aria-hidden="true" className="app-scrim" onClick={() => setSheetOpen(false)} />}

            <div className="review-workbench-v2">
              <section className="review-document-panel" aria-labelledby="review-document-title">
                <div className="review-section-heading">
                  <span aria-hidden="true"><FileText size={19} /></span>
                  <div>
                    <h2 id="review-document-title">Submitted document</h2>
                    <p>
                      {review.document
                        ? `${documentKind(review.document.contentType)} · ${formatBytes(review.document.sizeBytes)}`
                        : 'No document is attached to this cycle.'}
                    </p>
                  </div>
                </div>

                {!review.document && (
                  <div className="empty-state empty-state--compact">
                    <h3>Document unavailable</h3>
                    <p>This legacy review has no attached file. Use the feedback field to record the decision.</p>
                  </div>
                )}

                {review.document && isPdf && (
                  <>
                    {isOpen && <p className="review-mobile-mark-note">You can read this PDF here. For precise marks, use a larger screen; you can still save checking time and a decision below.</p>}
                    <PdfReviewViewer
                      activeAnnotationId={activeAnnotationId}
                      annotations={review.annotations}
                      fileUrl={review.document.downloadUrl}
                      onCreateAnnotation={isOpen ? createAnnotation : undefined}
                      onSelectAnnotation={(annotationId) => {
                        setActiveAnnotationId(annotationId)
                        setEditingAnnotation(null)
                      }}
                    />
                  </>
                )}

                {review.document && !isPdf && (
                  <div className="docx-review-note">
                    <FileText size={26} aria-hidden="true" />
                    <div>
                      <h3>DOCX review</h3>
                      <p>
                        In-app text marks are available for PDF only. Download the DOCX, check it in your editor,
                        then record feedback and the number of pages to redo here.
                      </p>
                      <a className="button button--secondary button--compact" href={review.document.downloadUrl}>
                        <Download size={16} aria-hidden="true" /> Download DOCX
                      </a>
                    </div>
                  </div>
                )}
              </section>

              <aside className={`review-side review-side-v2${sheetOpen ? ' review-side-v2--open' : ''}`} id="review-side">
                <button className="button button--secondary button--compact review-sheet-close" onClick={() => setSheetOpen(false)} type="button">
                  <X size={16} aria-hidden="true" /> Close actions
                </button>
                <section className="annotation-panel" aria-labelledby="annotation-panel-title" id="annotation-panel">
                  <div className="review-section-heading review-section-heading--compact">
                    <span aria-hidden="true"><Highlighter size={18} /></span>
                    <div>
                      <h2 id="annotation-panel-title">Marks</h2>
                      <p>{totalAnnotations === 0 ? 'No marks yet' : `${totalAnnotations} on this version`}</p>
                    </div>
                  </div>

                  {totalAnnotations === 0 ? (
                    <p className="quiet-empty">
                      {isPdf
                        ? 'Select text or draw a box in the document to add a mark.'
                        : 'Marks are available for PDF. Record your feedback below.'}
                    </p>
                  ) : (
                    <ol className="annotation-list">
                      {review.annotations.map((annotation) => {
                        const Icon = kindIcons[annotation.kind]
                        const isEditing = editingAnnotation?.id === annotation.id
                        return (
                          <li
                            className={`annotation-item${activeAnnotationId === annotation.id ? ' annotation-item--active' : ''}`}
                            id={`annotation-${annotation.id}`}
                            key={annotation.id}
                          >
                            <button
                              className="annotation-item__focus"
                              onClick={() => setActiveAnnotationId(annotation.id)}
                              type="button"
                            >
                              <span className="annotation-item__number">{annotationIndex.get(annotation.id)}</span>
                              <span className="annotation-item__body">
                                <span className="annotation-item__meta">
                                  <Icon size={14} aria-hidden="true" />
                                  Page {annotation.pageNumber}
                                </span>
                                {annotation.quotedText && <span className="annotation-item__quote">“{annotation.quotedText}”</span>}
                                {annotation.comment && <span>{annotation.comment}</span>}
                                {annotation.suggestedReplacement && (
                                  <span className="annotation-item__replacement">Use: {annotation.suggestedReplacement}</span>
                                )}
                              </span>
                            </button>
                            {isOpen && (
                              <div className="annotation-item__actions">
                                <button
                                  aria-label={`Edit mark ${annotationIndex.get(annotation.id)}`}
                                  className="pdf-tool pdf-tool--icon"
                                  onClick={() => startEditing(annotation)}
                                  type="button"
                                >
                                  <Pencil size={14} aria-hidden="true" />
                                </button>
                                <button
                                  aria-label={`Delete mark ${annotationIndex.get(annotation.id)}`}
                                  className="pdf-tool pdf-tool--icon pdf-tool--danger"
                                  onClick={() => skipDeleteConfirm ? void deleteAnnotation(annotation.id) : setDeleteCandidateId(annotation.id)}
                                  type="button"
                                >
                                  <Trash2 size={14} aria-hidden="true" />
                                </button>
                              </div>
                            )}
                            {isEditing && (
                              <form className="annotation-edit" onSubmit={(event) => void saveAnnotation(event)}>
                                <div className="field-group">
                                  <label htmlFor={`annotation-comment-${annotation.id}`}>Comment</label>
                                  <textarea
                                    id={`annotation-comment-${annotation.id}`}
                                    maxLength={4000}
                                    rows={3}
                                    value={editComment}
                                    onChange={(event) => setEditComment(event.target.value)}
                                  />
                                </div>
                                <div className="field-group">
                                  <label htmlFor={`annotation-replacement-${annotation.id}`}>Suggested replacement</label>
                                  <textarea
                                    id={`annotation-replacement-${annotation.id}`}
                                    maxLength={4000}
                                    rows={2}
                                    value={editReplacement}
                                    onChange={(event) => setEditReplacement(event.target.value)}
                                  />
                                </div>
                                {annotationError && <p className="field-error" role="alert">{annotationError}</p>}
                                <div className="annotation-draft__actions">
                                  <button className="button button--secondary button--compact" onClick={() => setEditingAnnotation(null)} type="button">
                                    <X size={15} aria-hidden="true" /> Cancel
                                  </button>
                                  <button className="button button--primary button--compact" type="submit">
                                    <Check size={15} aria-hidden="true" /> Save
                                  </button>
                                </div>
                              </form>
                            )}
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </section>

                {isOpen ? (
                  <>
                    <section className="review-time-panel review-side-card" aria-labelledby="expected-time-title" id="expected-time-panel">
                      <div className="review-section-heading review-section-heading--compact">
                        <span aria-hidden="true"><Clock3 size={18} /></span>
                        <div>
                          <h2 id="expected-time-title">Expected time</h2>
                          <p>Used for your weekly queue estimate.</p>
                        </div>
                      </div>
                      <form onSubmit={(event) => void saveExpectedTime(event)}>
                        <div className="review-time-fields">
                          <div className="field-group">
                            <label htmlFor="expected-hours">Hours</label>
                            <input
                              aria-invalid={Boolean(timeError)}
                              id="expected-hours"
                              inputMode="numeric"
                              max="1000"
                              min="0"
                              placeholder="0"
                              step="1"
                              type="number"
                              value={hours}
                              onChange={(event) => {
                                setHours(event.target.value)
                                setTimeError(null)
                                setTimeSaved(false)
                              }}
                            />
                          </div>
                          <div className="field-group">
                            <label htmlFor="expected-minutes">Minutes</label>
                            <input
                              aria-invalid={Boolean(timeError)}
                              id="expected-minutes"
                              inputMode="numeric"
                              max="59"
                              min="0"
                              placeholder="0"
                              step="1"
                              type="number"
                              value={minutes}
                              onChange={(event) => {
                                setMinutes(event.target.value)
                                setTimeError(null)
                                setTimeSaved(false)
                              }}
                            />
                          </div>
                        </div>
                        {timeError && <p className="field-error" role="alert">{timeError}</p>}
                        {timeSaved && <p className="form-success">Expected time saved.</p>}
                        <button className="button button--secondary button--full" disabled={isSavingTime} type="submit">
                          {isSavingTime ? 'Saving…' : 'Save expected time'}
                        </button>
                      </form>
                    </section>

                    <section className="review-decision-panel review-side-card" aria-labelledby="review-decision-title" id="review-decision-panel">
                      <div className="review-section-heading review-section-heading--compact">
                        <span aria-hidden="true"><ClipboardCheck size={19} /></span>
                        <div>
                          <h2 id="review-decision-title">Decision</h2>
                          <p>One decision closes this version.</p>
                        </div>
                      </div>
                      <div className="field-group">
                        <label htmlFor="review-feedback">Feedback</label>
                        <textarea
                          id="review-feedback"
                          maxLength={4000}
                          placeholder="Describe what is good or what must change."
                          rows={5}
                          value={feedback}
                          onChange={(event) => {
                            setFeedback(event.target.value)
                            setDecisionError(null)
                          }}
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor="correction-pages">Pages to redo if returned</label>
                        <input
                          id="correction-pages"
                          inputMode="text"
                          placeholder="e.g. 1, 2, 5–7"
                          type="text"
                          value={correctionPages}
                          onChange={(event) => {
                            setCorrectionPages(event.target.value)
                            setDecisionError(null)
                          }}
                        />
                        <p className="field-hint">Enter page numbers separated by commas. The translator sees these pages.</p>
                      </div>
                      {decisionError && <p className="form-alert" role="alert">{decisionError}</p>}
                      <div className="review-decision-actions">
                        <button
                          className="button button--secondary review-correction-button"
                          disabled={decisionInProgress != null}
                          type="button"
                          onClick={() => prepareDecision('CORRECTION_REQUESTED')}
                        >
                          <RotateCcw size={17} aria-hidden="true" />
                          {decisionInProgress === 'CORRECTION_REQUESTED' ? 'Returning…' : 'Return for correction'}
                        </button>
                        <button
                          className="button button--primary"
                          disabled={decisionInProgress != null}
                          type="button"
                          onClick={() => prepareDecision('APPROVED')}
                        >
                          <Check size={17} aria-hidden="true" />
                          {decisionInProgress === 'APPROVED' ? 'Approving…' : 'Approve version'}
                        </button>
                      </div>
                      <p className="review-decision-note">
                        {review.kind === 'WEEKLY'
                          ? 'Approving a weekly version keeps the activity open for daily work.'
                          : 'Approving the final version completes the activity.'}
                      </p>
                    </section>
                  </>
                ) : (
                  <section className="review-history-panel review-side-card" aria-labelledby="review-history-title">
                    <div className="review-section-heading review-section-heading--compact">
                      <span aria-hidden="true"><ClipboardCheck size={19} /></span>
                      <div>
                        <h2 id="review-history-title">Closed review</h2>
                        <p>This version is read-only.</p>
                      </div>
                    </div>
                    <dl className="review-history-list">
                      <div>
                        <dt>Result</dt>
                        <dd>{resultLabels[review.result!]}</dd>
                      </div>
                      <div>
                        <dt>Expected time</dt>
                        <dd>{knownHours == null ? 'Not recorded' : formatCheckingTime(knownHours)}</dd>
                      </div>
                      {review.correctionPages != null && (
                        <div>
                          <dt>Pages to redo</dt>
                          <dd>{review.correctionPageNumbers?.length ? review.correctionPageNumbers.join(', ') : formatPages(review.correctionPages)}</dd>
                        </div>
                      )}
                      <div>
                        <dt>Decision recorded</dt>
                        <dd>{formatDateTimeInAlmaty(review.decidedAt)}</dd>
                      </div>
                      <div className="review-history-list__feedback">
                        <dt>Feedback</dt>
                        <dd>{review.feedback || 'No feedback was recorded.'}</dd>
                      </div>
                    </dl>
                  </section>
                )}

                {review.previousCycles.length > 0 && (
                  <section className="review-side-card review-cycles-panel">
                    <button
                      aria-expanded={showCycles}
                      className="review-cycles-toggle"
                      onClick={() => setShowCycles((value) => !value)}
                      type="button"
                    >
                      <span>Earlier cycles ({review.previousCycles.length})</span>
                      <ChevronDown className={showCycles ? 'review-cycles-toggle__icon review-cycles-toggle__icon--open' : 'review-cycles-toggle__icon'} size={17} aria-hidden="true" />
                    </button>
                    <div hidden={!showCycles}>
                      <ol className="review-cycle-list review-cycle-list--compact">
                        {review.previousCycles.map((cycle) => (
                          <li className="review-cycle" key={cycle.id}>
                            <div className="review-cycle__heading">
                              <div>
                                <strong>Cycle {cycle.cycleNumber}</strong>
                                <span>{kindLabels[cycle.kind]} · {cycle.result ? resultLabels[cycle.result] : 'Open'}</span>
                              </div>
                              <time dateTime={cycle.submittedAt}>{formatDateTimeInAlmaty(cycle.submittedAt)}</time>
                            </div>
                            {cycle.feedback && <p className="review-cycle__feedback">{cycle.feedback}</p>}
                            <div className="review-cycle__meta">
                              {cycle.correctionPages != null && <span>Pages {cycle.correctionPageNumbers?.length ? cycle.correctionPageNumbers.join(', ') : formatPages(cycle.correctionPages)} to redo</span>}
                              <span>{cycle.annotationCount} marks</span>
                              {cycle.document && <a href={cycle.document.downloadUrl}>Download</a>}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </section>
                )}
              </aside>
            </div>
            <div className="review-mobile-bar">
              <strong>{totalAnnotations} {totalAnnotations === 1 ? 'mark' : 'marks'}</strong>
              <button className="button button--primary" onClick={() => setSheetOpen(true)} type="button">
                {isOpen ? 'Decide' : 'View decision'}
              </button>
            </div>
          </>
        )}
      </PageTemplate>
        {deleteCandidateId != null && <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteCandidateId(null) }}>
          <section aria-labelledby="mark-delete-title" aria-modal="true" className="notification-dialog" role="dialog">
            <header><h2 id="mark-delete-title">Delete this mark?</h2><button aria-label="Cancel deletion" onClick={() => setDeleteCandidateId(null)} type="button"><X size={20} /></button></header>
            <p>The mark and its comment will be removed from this open review.</p>
            <label className="review-delete-preference"><input checked={rememberSkipDelete} onChange={(event) => setRememberSkipDelete(event.target.checked)} type="checkbox" /> Don’t ask again in this browser</label>
            <div className="notification-dialog__actions"><button className="button button--secondary" onClick={() => setDeleteCandidateId(null)} type="button">Cancel</button>
              <button className="button button--primary" onClick={() => void deleteAnnotation(deleteCandidateId)} type="button">Delete mark</button></div>
          </section>
        </div>}
        {pendingDecision && review && <div className="notification-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) cancelDecision() }}>
          <section aria-labelledby="review-confirm-title" aria-modal="true" className="notification-dialog review-confirm-dialog" onKeyDown={(event) => { if (event.key === 'Escape') cancelDecision() }} role="dialog">
            <header><h2 id="review-confirm-title">{pendingDecision === 'APPROVED' ? 'Approve this version?' : 'Return this version?'}</h2><button aria-label="Cancel decision" onClick={cancelDecision} type="button"><X size={20} /></button></header>
            <p>{review.activityNumber} · {review.activityName}</p>
            {feedback.trim() && <blockquote className="review-confirm-dialog__feedback">{feedback.trim()}</blockquote>}
            {pendingDecision === 'CORRECTION_REQUESTED' && <p>Pages to redo: {parseCorrectionPages(correctionPages)?.join(', ')}. The translator will receive your feedback.</p>}
            <p>This decision closes the review and cannot be changed.</p>
            <div className="notification-dialog__actions">
              <button autoFocus className="button button--secondary" onClick={cancelDecision} type="button">Keep reviewing</button>
              <button className="button button--primary" onClick={() => void decide(pendingDecision)} type="button">{pendingDecision === 'APPROVED' ? 'Confirm approval' : 'Confirm return'}</button>
            </div>
          </section>
        </div>}
    </WorkspaceLayout>
  )
}
