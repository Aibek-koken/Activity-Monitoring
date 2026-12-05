import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import type { ChiefEditorReview } from '../types/review'

const editor = {
  email: 'editor@easylang.local',
  fullName: 'Elena Petrova',
  id: 4,
  initials: 'EP',
  role: 'CHIEF_EDITOR',
}

const queueReview = {
  activityId: 101,
  activityName: 'Privacy policy translation',
  activityNumber: 'EL-2026-001',
  cycleNumber: 2,
  kind: 'FINAL',
  annotationCount: 0,
  expectedCheckingHours: null,
  hasDocument: true,
  id: 902,
  projectId: 21,
  projectName: 'Central Asia Legal Portal',
  submittedAt: '2026-11-09T06:30:00Z',
}

const openReview: ChiefEditorReview = {
  ...queueReview,
  activityStatus: 'UNDER_CHECKING',
  kind: 'FINAL',
  annotations: [],
  previousCycles: [],
  decidedAt: null,
  document: {
    contentType: 'application/pdf',
    downloadUrl: '/api/v1/reviews/902/document',
    originalName: 'privacy-policy-corrected.pdf',
    sha256: '9fc58f1b2fe47f3a089c51d0eea8441d83aa21844f3d764883d00bf1a9b31824',
    sizeBytes: 245760,
  },
  feedback: null,
  result: null,
}

const closedReview: ChiefEditorReview = {
  ...openReview,
  decidedAt: '2026-11-10T08:45:00Z',
  expectedCheckingHours: 1.5,
  feedback: 'Terminology and date formatting corrected.',
  result: 'APPROVED',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    status,
  })
}

function installFetch(review = openReview) {
  let decided = false
  let savedHours: number | null = null
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)

    if (url.endsWith('/v1/auth/me')) return jsonResponse(editor)
    if (url.endsWith('/v1/chief-editor/projects')) {
      return jsonResponse({ projects: [
        { createdDate: '2026-08-15', id: 21, projectName: 'Central Asia Legal Portal', responsible: true },
        { createdDate: '2026-08-20', id: 22, projectName: 'Retail Launch Localization', responsible: true },
      ] })
    }
    if (url.includes('/v1/chief-editor/reviews?')) {
      return jsonResponse({ page: 0, reviews: decided ? [] : [queueReview], size: 20, totalElements: decided ? 0 : 1, totalPages: 1 })
    }
    if (url.endsWith('/v1/chief-editor/workload')) {
      return jsonResponse({
        availableWeeklyHours: savedHours,
        completeForecast: false,
        knownExpectedHours: 3.5,
        missingEstimateCount: 1,
        openCount: 2,
        queueExceedsWeek: savedHours == null ? null : 3.5 > savedHours,
        remainingHours: savedHours == null ? null : savedHours - 3.5,
      })
    }
    if (url.endsWith('/v1/chief-editor/availability')) {
      if (init?.method === 'PUT') savedHours = (JSON.parse(String(init.body)) as { weeklyHours: number }).weeklyHours
      return jsonResponse({ weeklyHours: savedHours, updatedAt: savedHours == null ? null : '2026-11-10T08:45:00Z' })
    }
    if (url.endsWith('/v1/chief-editor/reviews/902') && (!init?.method || init.method === 'GET')) {
      return jsonResponse(review)
    }
    if (url.endsWith('/v1/auth/csrf')) {
      return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
    }
    if (url.endsWith('/v1/chief-editor/reviews/902/expected-time')) {
      const payload = JSON.parse(String(init?.body)) as { expectedCheckingHours: number }
      return jsonResponse({ ...openReview, expectedCheckingHours: payload.expectedCheckingHours })
    }
    if (url.endsWith('/v1/chief-editor/reviews/902/decision')) {
      decided = true
      const payload = JSON.parse(String(init?.body)) as { feedback: string; result: string }
      return jsonResponse({
        ...openReview,
        decidedAt: '2026-11-10T08:45:00Z',
        feedback: payload.feedback,
        result: payload.result,
      })
    }
    if (url.endsWith('/v1/workspaces/chief-editor')) {
      return jsonResponse({ message: 'Ready', role: 'CHIEF_EDITOR', userName: 'Elena Petrova' })
    }

    throw new Error(`Unhandled request: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

describe('Chief Editor review flow', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    localStorage.removeItem('easylang:navigation-hidden')
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.removeItem('easylang:navigation-hidden')
  })

  it('renders the editor sidebar as one unit with live indicators and a rail toggle', async () => {
    installFetch()
    renderAt('/chief-editor')

    const navigation = await screen.findByRole('navigation', { name: 'Chief Editor navigation' })
    expect(within(navigation).getByRole('link', { name: /Review queue/ })).toHaveAttribute('href', '/chief-editor')
    expect(within(navigation).getByRole('link', { name: /Workload/ })).toHaveAttribute('href', '/chief-editor/workload')
    expect(within(navigation).getByRole('link', { name: /My projects/ })).toHaveAttribute('href', '/chief-editor/projects')
    await waitFor(() => {
      expect(within(navigation).getByRole('link', { name: /Review queue/ }).textContent).toContain('2')
      expect(within(navigation).getByRole('link', { name: /My projects/ }).textContent).toContain('2')
    })
    expect(screen.queryByRole('link', { name: 'Central Asia Legal Portal' })).not.toBeInTheDocument()

    const collapse = screen.getByRole('button', { name: 'Collapse navigation' })
    expect(collapse).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(collapse)
    expect(screen.getByRole('button', { name: 'Expand navigation' })).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Expand navigation' }))
    expect(screen.getByRole('button', { name: 'Collapse navigation' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the cross-project queue, one summary strip, and the next open review', async () => {
    installFetch()
    renderAt('/chief-editor')

    expect(await screen.findByRole('heading', { name: 'Review queue' })).toBeInTheDocument()
    const navigation = screen.getByRole('navigation', { name: 'Chief Editor navigation' })
    expect(within(navigation).getByRole('link', { name: /Review queue/ })).toHaveAttribute('href', '/chief-editor')
    expect(within(navigation).getByRole('link', { name: /My projects/ })).toHaveAttribute('href', '/chief-editor/projects')
    expect(screen.getByRole('link', { name: 'Workload' })).toHaveAttribute('href', '/chief-editor/workload')

    expect(screen.getByText('Open versions')).toBeInTheDocument()
    expect(screen.getByText('Known queue hours')).toBeInTheDocument()
    expect(await screen.findByText('3 h 30 min')).toBeInTheDocument()
    expect(screen.getByText(/Unscored: 1 version has no checking-time estimate/)).toBeInTheDocument()
    expect(await screen.findByText('Weekly availability is not set')).toBeInTheDocument()

    const nextReview = screen.getByRole('heading', { name: 'Next open review' }).closest('section')!
    expect(within(nextReview).getByRole('link', { name: /Privacy policy translation/ })).toHaveAttribute('href', '/chief-editor/reviews/902')
    expect(screen.getAllByRole('link', { name: /Privacy policy translation/ })[0]).toHaveAttribute('href', '/chief-editor/reviews/902')
    expect(screen.getByLabelText('Project')).toHaveValue('')
    expect(screen.getByLabelText('Version')).toHaveValue('')

    fireEvent.click(screen.getByRole('button', { name: 'Help' }))
    expect(screen.getByRole('dialog', { name: 'Chief Editor guide' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))
    fireEvent.click(screen.getByRole('button', { name: 'Profile: Elena Petrova' }))
    expect(screen.getByRole('status')).toHaveTextContent('editor@easylang.local')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('shows document download, expected time, feedback, and both decisions for an open review', async () => {
    installFetch()
    renderAt('/chief-editor/reviews/902')

    expect(await screen.findByRole('heading', { name: 'Privacy policy translation — Cycle 2' })).toBeInTheDocument()
    expect(screen.getByText('Cycle 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Download original/ })).toHaveAttribute(
      'href',
      '/api/v1/reviews/902/document',
    )
    expect(screen.getByLabelText('Hours')).toBeInTheDocument()
    expect(screen.getByLabelText('Minutes')).toBeInTheDocument()
    expect(screen.getByLabelText('Feedback')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve version' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Return for correction' })).toBeInTheDocument()
    expect(document.querySelector('.review-workbench-nav')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Marks' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Expected time' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Decision' })).toBeInTheDocument()
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument()
    const navigation = screen.getByRole('navigation', { name: 'Chief Editor navigation' })
    expect(within(navigation).getByRole('link', { name: /Review queue/ })).toHaveAttribute('href', '/chief-editor')
    expect(screen.getByRole('link', { name: 'Back to Central Asia Legal Portal' })).toHaveAttribute('href', '/chief-editor?project=21')
    fireEvent.click(within(navigation).getByRole('link', { name: /Review queue/ }))
    expect(await screen.findByRole('heading', { name: 'Review queue' })).toBeInTheDocument()
    expect(window.location.search).toBe('')
  })

  it('compares known whole-queue hours with saved availability while keeping unscored reviews separate', async () => {
    installFetch()
    renderAt('/chief-editor/workload')
    const availability = await screen.findByLabelText('Hours I can review per week')
    expect(screen.getByText(/Unscored: 1 version is not included in the hours above/)).toBeInTheDocument()
    fireEvent.change(availability, { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }))
    expect(await screen.findByText('Over your 2 h week by 1 h 30 min')).toBeInTheDocument()
    fireEvent.change(availability, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }))
    expect(await screen.findByText('Known hours fit within your 5 h week')).toBeInTheDocument()
  })

  it('saves hours and minutes with CSRF and refreshes the visible value', async () => {
    const fetchMock = installFetch()
    renderAt('/chief-editor/reviews/902')

    const hours = await screen.findByLabelText('Hours', {}, { timeout: 10000 })
    const minutes = screen.getByLabelText('Minutes')
    fireEvent.change(hours, { target: { value: '1' } })
    fireEvent.change(minutes, { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save expected time' }))

    expect(await screen.findByText('Expected time saved.')).toBeInTheDocument()
    expect(hours).toHaveValue(1)
    expect(minutes).toHaveValue(10)
    const [, request] = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/expected-time'))!
    expect(request).toMatchObject({
      body: JSON.stringify({ expectedCheckingHours: 1.17 }),
      headers: { 'X-XSRF-TOKEN': 'csrf-token' },
      method: 'PUT',
    })
  })

  it('requires feedback for correction and returns to the queue after closing the version', async () => {
    const fetchMock = installFetch()
    renderAt('/chief-editor/reviews/902')

    await screen.findByRole('heading', { name: 'Privacy policy translation — Cycle 2' })
    fireEvent.click(screen.getByRole('button', { name: 'Return for correction' }))
    expect(screen.getByText('Enter feedback before returning the version.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/decision'))).toBe(false)

    fireEvent.change(screen.getByLabelText('Feedback'), { target: { value: 'Fix the company name and the final date.' } })
    fireEvent.change(screen.getByLabelText('Pages to redo if returned'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Return for correction' }))
    expect(screen.getByRole('dialog', { name: 'Return this version?' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/decision'))).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }))

    expect(await screen.findByRole('status')).toHaveTextContent('EL-2026-001: returned for correction')
    expect(window.location.pathname).toBe('/chief-editor')
    expect(screen.queryByText('Privacy policy translation')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Feedback')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve version' })).not.toBeInTheDocument()
  })

  it('shows a previously closed review and its cycle history read-only', async () => {
    installFetch(closedReview)
    renderAt('/chief-editor/reviews/902')

    expect(await screen.findAllByText('Approved')).toHaveLength(2)
    expect(screen.getByText('Terminology and date formatting corrected.')).toBeInTheDocument()
    expect(screen.getByText('1 h 30 min')).toBeInTheDocument()
    expect(screen.getByText(/Decision recorded/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Download original/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Hours')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Request correction' })).not.toBeInTheDocument()
  })

  it('keeps a failed review decision editable and shows the backend error', async () => {
    const fetchMock = installFetch()
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/v1/auth/me')) return jsonResponse(editor)
      if (url.endsWith('/v1/chief-editor/projects')) return jsonResponse({ projects: [] })
      if (url.includes('/v1/chief-editor/reviews?')) return jsonResponse({ page: 0, reviews: [], size: 20, totalElements: 0, totalPages: 0 })
      if (url.endsWith('/v1/chief-editor/workload')) return jsonResponse({ availableWeeklyHours: null, completeForecast: true, knownExpectedHours: 0, missingEstimateCount: 0, openCount: 0, queueExceedsWeek: null, remainingHours: null })
      if (url.endsWith('/v1/chief-editor/availability')) return jsonResponse({ weeklyHours: null, updatedAt: null })
      if (url.endsWith('/v1/chief-editor/reviews/902') && (!init?.method || init.method === 'GET')) return jsonResponse(openReview)
      if (url.endsWith('/v1/auth/csrf')) return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'csrf-token' })
      if (url.endsWith('/decision')) return jsonResponse({ message: 'This review was already closed.', status: 409 }, 409)
      throw new Error(`Unhandled request: ${url}`)
    })
    renderAt('/chief-editor/reviews/902')

    await screen.findByLabelText('Feedback')
    fireEvent.click(screen.getByRole('button', { name: 'Approve version' }))
    expect(screen.getByRole('dialog', { name: 'Approve this version?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keep reviewing' }))
    expect(screen.queryByRole('dialog', { name: 'Approve this version?' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/decision'))).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Approve version' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm approval' }))

    expect(await screen.findByText('This review was already closed.')).toBeInTheDocument()
    expect(screen.getByLabelText('Feedback')).toBeInTheDocument()
  })
})
