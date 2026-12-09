import { useEffect, useState } from 'react'

type Result<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; error: unknown }

// Each refresh starts a new read. Delayed results belong only to the read that issued them.
export function useProgressRequest<T>(read: () => Promise<T>, revision: number): Result<T> {
  const [settled, setSettled] = useState<{ revision: number; result: Result<T> } | null>(null)
  useEffect(() => {
    let current = true
    void read().then(
      (data) => { if (current) setSettled({ revision, result: { status: 'ready', data } }) },
      (error: unknown) => { if (current) setSettled({ revision, result: { status: 'error', error } }) },
    )
    return () => { current = false }
  }, [read, revision])
  return settled?.revision === revision ? settled.result : { status: 'loading' }
}
