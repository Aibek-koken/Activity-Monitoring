import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

interface UnsavedChangesContextValue {
  setDirty: (key: string, dirty: boolean) => void
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null)

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const dirtyKeys = useRef(new Map<string, boolean>())
  const [isDirty, setIsDirty] = useState(false)
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const pendingPathRef = useRef<string | null>(null)
  pendingPathRef.current = pendingPath

  const setDirty = useCallback((key: string, dirty: boolean) => {
    if (dirty) dirtyKeys.current.set(key, true)
    else dirtyKeys.current.delete(key)
    setIsDirty(dirtyKeys.current.size > 0)
  }, [])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (dirtyKeys.current.size === 0) return
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest<HTMLAnchorElement>('a[href]')
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      event.preventDefault()
      event.stopPropagation()
      setPendingPath(`${url.pathname}${url.search}${url.hash}`)
    }

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyKeys.current.size === 0) return
      event.preventDefault()
      event.returnValue = ''
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [])

  useEffect(() => {
    if (!pendingPath) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPendingPath(null)
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [pendingPath])

  const leave = () => {
    const path = pendingPathRef.current
    dirtyKeys.current.clear()
    setIsDirty(false)
    setPendingPath(null)
    if (path) navigate(path)
  }

  const contextValue = useMemo(() => ({ setDirty }), [setDirty])

  return (
    <UnsavedChangesContext.Provider value={contextValue}>
      {children}
      {pendingPath && (
        <div className="unsaved-changes-backdrop" role="presentation">
          <section
            aria-labelledby="unsaved-changes-title"
            aria-modal="true"
            className="unsaved-changes-dialog"
            role="dialog"
          >
            <div className="unsaved-changes-dialog__head">
              <span aria-hidden="true" className="unsaved-changes-dialog__icon"><AlertTriangle size={20} /></span>
              <h2 id="unsaved-changes-title">Leave without saving?</h2>
              <button
                aria-label="Stay on this page"
                className="unsaved-changes-dialog__close"
                onClick={() => setPendingPath(null)}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            <p>Your changes on this page have not been saved. If you leave now, they will be lost.</p>
            <div className="unsaved-changes-dialog__actions">
              <button className="button button--secondary" onClick={() => setPendingPath(null)} type="button">Stay on page</button>
              <button className="button button--primary" onClick={leave} type="button">Leave without saving</button>
            </div>
          </section>
        </div>
      )}
      <span aria-live="polite" className="sr-only">{isDirty ? 'This page has unsaved changes.' : ''}</span>
    </UnsavedChangesContext.Provider>
  )
}

/**
 * Register a page's unsaved state. Internal links and browser unloads are
 * guarded while at least one registered page is dirty.
 */
export function useUnsavedChanges(dirty: boolean) {
  const context = useContext(UnsavedChangesContext)
  const key = useId()
  const setDirty = context?.setDirty

  useEffect(() => {
    if (!setDirty) return
    setDirty(key, dirty)
    return () => setDirty(key, false)
  }, [dirty, key, setDirty])
}
