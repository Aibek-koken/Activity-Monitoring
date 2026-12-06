import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertCircle, CheckCircle2, Info, Undo2, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

export type FeedbackTone = 'success' | 'error' | 'info'

export interface DeferredUndo {
  mode: 'deferred'
  label?: string
  commit: () => Promise<unknown>
  restore: () => void
  restoredMessage: string
}

export interface InverseUndo {
  mode: 'inverse'
  label?: string
  run: () => Promise<unknown>
  revertedMessage: string
}

export type UndoSpec = DeferredUndo | InverseUndo

export interface FeedbackOptions {
  message: string
  tone?: FeedbackTone
  undo?: UndoSpec
  durationMs?: number
  nextAction?: { label: string; to: string }
}

export type FlashTone = 'saved' | 'complete' | 'updated'

interface FeedbackItem extends FeedbackOptions {
  id: number
  tone: FeedbackTone
  remaining: number
  paused: boolean
}

interface FeedbackContextValue {
  notify: (options: FeedbackOptions) => void
  dismiss: (id: number) => void
  undo: (id: number) => Promise<void>
  flash: (elementId: string, badge: string, tone?: FlashTone) => void
  clearFlashes: () => void
  runMutation: <T>(options: {
    action: () => Promise<T>
    message: string | ((value: T) => string)
    tone?: FeedbackTone
    highlightId?: string
    badge?: string
    highlightTone?: FlashTone
    undo?: UndoSpec
    errorMessage?: string
    durationMs?: number
    nextAction?: { label: string; to: string }
  }) => Promise<T>
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null)

const UNDO_WINDOW_MS = 10_000
const PLAIN_WINDOW_MS = 6_500

let nextId = 1

function clearFlashAttributes() {
  document.querySelectorAll<HTMLElement>('[data-flash]').forEach((element) => {
    element.removeAttribute('data-flash')
    element.removeAttribute('data-flash-badge')
    element.classList.remove('is-flash')
  })
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [items, setItems] = useState<FeedbackItem[]>([])
  const itemsRef = useRef<FeedbackItem[]>([])
  const timersRef = useRef(new Map<number, number>())
  itemsRef.current = items

  const remove = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer != null) window.clearTimeout(timer)
    timersRef.current.delete(id)
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const commitDeferred = useCallback((undo: DeferredUndo) => {
    void undo.commit().catch(() => {
      undo.restore()
      setItems((current) => [...current, {
        id: nextId++,
        message: 'The change could not be completed. The item was restored.',
        tone: 'error',
        remaining: PLAIN_WINDOW_MS,
        paused: false,
      }])
    })
  }, [])

  const expire = useCallback((id: number) => {
    const item = itemsRef.current.find((entry) => entry.id === id)
    if (!item) return
    if (item.undo?.mode === 'deferred') commitDeferred(item.undo)
    remove(id)
  }, [commitDeferred, remove])

  const notify = useCallback((options: FeedbackOptions) => {
    const hasUndo = Boolean(options.undo)
    const current = itemsRef.current
    const undoItems = current.filter((item) => item.undo)
    const oldestUndo = hasUndo && undoItems.length >= 3 ? undoItems[0] : undefined
    const base = oldestUndo ? current.filter((item) => item.id !== oldestUndo.id) : current
    setItems([...base, {
      ...options,
      id: nextId++,
      tone: options.tone ?? 'success',
      remaining: options.durationMs ?? (hasUndo ? UNDO_WINDOW_MS : PLAIN_WINDOW_MS),
      paused: false,
    }])
    if (oldestUndo?.undo?.mode === 'deferred') commitDeferred(oldestUndo.undo)
  }, [commitDeferred])

  const dismiss = useCallback((id: number) => {
    const item = itemsRef.current.find((entry) => entry.id === id)
    if (item?.undo?.mode === 'deferred') commitDeferred(item.undo)
    remove(id)
  }, [commitDeferred, remove])

  const undo = useCallback(async (id: number) => {
    const item = itemsRef.current.find((entry) => entry.id === id)
    if (!item?.undo) return
    const spec = item.undo
    remove(id)
    if (spec.mode === 'deferred') {
      spec.restore()
      notify({ message: spec.restoredMessage, tone: 'success' })
      return
    }
    try {
      await spec.run()
      notify({ message: spec.revertedMessage, tone: 'success' })
    } catch {
      notify({ message: `Undo failed. ${item.message} still applies.`, tone: 'error' })
    }
  }, [notify, remove])

  const flash = useCallback((elementId: string, badge: string, tone: FlashTone = 'saved') => {
    const element = document.getElementById(elementId)
    if (!element) return
    element.setAttribute('data-flash', 'true')
    element.setAttribute('data-flash-badge', badge)
    element.setAttribute('data-flash-tone', tone)
    element.classList.remove('is-flash')
    // Restart the CSS animation on repeated changes.
    void element.offsetWidth
    element.classList.add('is-flash')
    if (typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'center', behavior: 'auto' })
    }
  }, [])

  const clearFlashes = useCallback(() => clearFlashAttributes(), [])

  const runMutation = useCallback(async <T,>(options: {
    action: () => Promise<T>
    message: string | ((value: T) => string)
    tone?: FeedbackTone
    highlightId?: string
    badge?: string
    highlightTone?: FlashTone
    undo?: UndoSpec
    errorMessage?: string
    durationMs?: number
    nextAction?: { label: string; to: string }
  }): Promise<T> => {
    try {
      const result = await options.action()
      notify({
        message: typeof options.message === 'function' ? options.message(result) : options.message,
        tone: options.tone,
        undo: options.undo,
        durationMs: options.durationMs,
        nextAction: options.nextAction,
      })
      if (options.highlightId) flash(options.highlightId, options.badge ?? 'Updated', options.highlightTone)
      return result
    } catch (error) {
      notify({
        message: options.errorMessage ?? 'The change could not be saved. Try again.',
        tone: 'error',
      })
      throw error
    }
  }, [flash, notify])

  // A navigation ends the current feedback cycle: deferred requests commit and
  // highlights disappear. This is the D4a flush rule.
  useEffect(() => {
    return () => {
      const pending = itemsRef.current
      for (const item of pending) {
        if (item.undo?.mode === 'deferred') commitDeferred(item.undo)
      }
      if (pending.some((item) => item.undo?.mode === 'deferred')) {
        setItems((current) => current.filter((item) => item.undo?.mode !== 'deferred'))
      }
      clearFlashAttributes()
    }
  }, [location.pathname, location.search, commitDeferred])

  useEffect(() => {
    const pageHide = () => {
      for (const item of itemsRef.current) {
        if (item.undo?.mode === 'deferred') void item.undo.commit()
      }
    }
    window.addEventListener('pagehide', pageHide)
    return () => window.removeEventListener('pagehide', pageHide)
  }, [])

  useEffect(() => {
    const activeIds = new Set(items.map((item) => item.id))
    for (const [id, timer] of timersRef.current) {
      if (!activeIds.has(id)) {
        window.clearTimeout(timer)
        timersRef.current.delete(id)
      }
    }
    for (const item of items) {
      if (item.paused) {
        const timer = timersRef.current.get(item.id)
        if (timer != null) window.clearTimeout(timer)
        timersRef.current.delete(item.id)
        continue
      }
      if (!timersRef.current.has(item.id)) {
        timersRef.current.set(item.id, window.setTimeout(() => expire(item.id), item.remaining))
      }
    }
  }, [expire, items])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const value = useMemo<FeedbackContextValue>(() => ({
    notify,
    dismiss,
    undo,
    flash,
    clearFlashes,
    runMutation,
  }), [clearFlashes, dismiss, flash, notify, runMutation, undo])

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="feedback-region" aria-label="Change notifications">
        {items.map((item) => (
          <div
            aria-atomic="true"
            className={`feedback-message feedback-message--${item.tone}`}
            data-testid="feedback-message"
            key={item.id}
            onBlur={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, paused: false } : entry))}
            onFocus={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, paused: true } : entry))}
            onMouseEnter={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, paused: true } : entry))}
            onMouseLeave={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, paused: false } : entry))}
            role={item.tone === 'error' ? 'alert' : 'status'}
          >
            <span className="feedback-message__icon" aria-hidden="true">
              {item.tone === 'error' ? <AlertCircle size={18} /> : item.tone === 'info' ? <Info size={18} /> : <CheckCircle2 size={18} />}
            </span>
            <p>{item.message}</p>
            {item.nextAction && (
              <Link className="feedback-message__action" onClick={() => dismiss(item.id)} to={item.nextAction.to}>
                {item.nextAction.label}
              </Link>
            )}
            {item.undo && (
              <button className="feedback-message__undo" onClick={() => void undo(item.id)} type="button">
                <Undo2 aria-hidden="true" size={16} /> {item.undo.label ?? 'Undo'}
              </button>
            )}
            <button aria-label="Dismiss message" className="feedback-message__close" onClick={() => dismiss(item.id)} type="button">
              <X aria-hidden="true" size={16} />
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  )
}

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext)
  return context ?? fallbackFeedback
}

const fallbackFeedback: FeedbackContextValue = {
  notify: () => {},
  dismiss: () => {},
  undo: async () => {},
  flash: (elementId, badge, tone = 'saved') => {
    const element = document.getElementById(elementId)
    if (!element) return
    element.setAttribute('data-flash', 'true')
    element.setAttribute('data-flash-badge', badge)
    element.setAttribute('data-flash-tone', tone)
  },
  clearFlashes: () => clearFlashAttributes(),
  runMutation: async (options) => {
    const result = await options.action()
    if (options.highlightId) {
      const element = document.getElementById(options.highlightId)
      if (element) {
        element.setAttribute('data-flash', 'true')
        element.setAttribute('data-flash-badge', options.badge ?? 'Updated')
        element.setAttribute('data-flash-tone', options.highlightTone ?? 'saved')
      }
    }
    return result
  },
}

export function useMutationFeedback() {
  const { runMutation, notify, flash } = useFeedback()
  return { runMutation, notify, flash }
}

export function describeChange(object: string, action: string): string {
  return `${object} · ${action}`
}
