import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, Link } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackProvider, useMutationFeedback } from './Feedback'

function Harness({ commit, restore = vi.fn() }: { commit: () => Promise<unknown>; restore?: () => void }) {
  const { notify } = useMutationFeedback()
  return (
    <button
      onClick={() => notify({
        message: 'Removed Amara Osei · EL-2026-124',
        tone: 'success',
        undo: {
          mode: 'deferred',
          commit,
          restore,
          restoredMessage: 'Restored Amara Osei · EL-2026-124',
        },
      })}
      type="button"
    >
      Remove
    </button>
  )
}

function renderHarness(commit: () => Promise<unknown>) {
  const restore = vi.fn()
  render(
    <MemoryRouter initialEntries={['/one']}>
      <FeedbackProvider>
        <Routes>
          <Route path="/one" element={<><Harness commit={commit} restore={restore} /><Link to="/two">Go to two</Link></>} />
          <Route path="/two" element={<p>Second page</p>} />
        </Routes>
      </FeedbackProvider>
    </MemoryRouter>,
  )
  return { restore }
}

describe('FeedbackProvider deferred undo', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it('does not send the deferred request when Undo is clicked', async () => {
    const commit = vi.fn().mockResolvedValue(undefined)
    const { restore } = renderHarness(commit)

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByText(/Removed Amara Osei/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(commit).not.toHaveBeenCalled()
    expect(restore).toHaveBeenCalled()
    expect(screen.getByText(/Restored Amara Osei/)).toBeInTheDocument()
  })

  it('commits once when the 10-second window ends', async () => {
    const commit = vi.fn().mockResolvedValue(undefined)
    renderHarness(commit)

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(commit).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(10_050) })
    expect(commit).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('flushes deferred requests on navigation', async () => {
    const commit = vi.fn().mockResolvedValue(undefined)
    renderHarness(commit)

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    fireEvent.click(screen.getByRole('link', { name: 'Go to two' }))
    expect(screen.getByText('Second page')).toBeInTheDocument()
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it('commits the oldest when a fourth undo appears', async () => {
    const commit = vi.fn().mockResolvedValue(undefined)
    renderHarness(commit)

    const remove = screen.getByRole('button', { name: 'Remove' })
    fireEvent.click(remove)
    fireEvent.click(remove)
    fireEvent.click(remove)
    expect(commit).not.toHaveBeenCalled()
    fireEvent.click(remove)
    expect(commit).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('status')).toHaveLength(3)
  })
})
