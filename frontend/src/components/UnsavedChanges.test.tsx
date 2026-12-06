import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { UnsavedChangesProvider, useUnsavedChanges } from './UnsavedChanges'

function Editor({ dirty }: { dirty: boolean }) {
  useUnsavedChanges(dirty)
  const location = useLocation()
  return (
    <div>
      <p data-testid="path">{location.pathname}</p>
      <label>Draft<input /></label>
      <Link to="/next">Go next</Link>
    </div>
  )
}

function renderEditor(path = '/editor') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UnsavedChangesProvider>
        <Routes>
          <Route path="/editor" element={<Editor dirty />} />
          <Route path="/next" element={<><Editor dirty={false} /><p>Next page</p></>} />
        </Routes>
      </UnsavedChangesProvider>
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe('unsaved changes guard', () => {
  it('asks before leaving a dirty page and can stay', () => {
    renderEditor()
    fireEvent.click(screen.getByRole('link', { name: 'Go next' }))
    expect(screen.getByRole('heading', { name: 'Leave without saving?' })).toBeInTheDocument()
    expect(screen.getByTestId('path')).toHaveTextContent('/editor')
    fireEvent.click(screen.getByRole('button', { name: 'Stay on page' }))
    expect(screen.queryByRole('heading', { name: 'Leave without saving?' })).not.toBeInTheDocument()
    expect(screen.getByTestId('path')).toHaveTextContent('/editor')
  })

  it('leaves after confirmation and does not block a clean page', () => {
    renderEditor()
    fireEvent.click(screen.getByRole('link', { name: 'Go next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Leave without saving' }))
    expect(screen.getByTestId('path')).toHaveTextContent('/next')
    expect(screen.getByText('Next page')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Go next' }))
    expect(screen.queryByRole('heading', { name: 'Leave without saving?' })).not.toBeInTheDocument()
  })
})
