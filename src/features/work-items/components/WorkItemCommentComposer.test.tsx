import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { apiUrl, server } from '@/test/msw-server'
import { createTestQueryClient, createWrapper } from '@/test/query-wrapper'
import { WorkItemCommentComposer } from './WorkItemCommentComposer'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

const WORK_ITEM_ID = '11111111-1111-1111-1111-111111111111'
const PROJECT_ID = '22222222-2222-2222-2222-222222222222'
const COMMENTS_URL = apiUrl(`/v1/flowboard/work-items/${WORK_ITEM_ID}/comments`)

function serveCommentPost() {
  const bodies: unknown[] = []
  server.use(
    http.post(COMMENTS_URL, async ({ request }) => {
      bodies.push(await request.json())
      return new HttpResponse(null, { status: 202 })
    }),
  )
  return bodies
}

function renderComposer() {
  const onAdded = vi.fn()
  const Wrapper = createWrapper(createTestQueryClient())
  render(
    <Wrapper>
      <WorkItemCommentComposer workItemId={WORK_ITEM_ID} projectId={PROJECT_ID} onAdded={onAdded} />
    </Wrapper>,
  )
  return { onAdded, textarea: screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Add a comment' }) }
}

describe('WorkItemCommentComposer', () => {
  it('previews the comment without publishing it (FLW-59 C2)', () => {
    const bodies = serveCommentPost()
    const { textarea } = renderComposer()

    fireEvent.change(textarea, { target: { value: '- [x] done\n- `code`' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))

    const panel = screen.getByRole('tabpanel')
    expect(panel.querySelector('input[type="checkbox"]')).not.toBeNull()
    expect(panel.querySelector('code')?.textContent).toBe('code')
    fireEvent.click(screen.getByRole('tab', { name: 'Write' }))
    expect(textarea.value).toBe('- [x] done\n- `code`')
    expect(bodies).toEqual([])
  })

  it('publishes once from the preview, then clears and returns to Write', async () => {
    const bodies = serveCommentPost()
    const { onAdded, textarea } = renderComposer()

    fireEvent.change(textarea, { target: { value: '\n  **hi**  \n' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }))

    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: '  **hi**' }])
    const fresh = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Add a comment' })
    expect(fresh.value).toBe('')
    expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute('aria-selected', 'true')
  })

  it('formats the selection from the toolbar and publishes the Markdown', async () => {
    const bodies = serveCommentPost()
    const { onAdded, textarea } = renderComposer()

    fireEvent.change(textarea, { target: { value: 'ship it' } })
    textarea.setSelectionRange(5, 7)
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }))

    expect(textarea.value).toBe('ship **it**')
    expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([7, 9])
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }))
    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: 'ship **it**' }])
  })

  it('formats with Ctrl+B and continues a list on Enter', () => {
    serveCommentPost()
    const { textarea } = renderComposer()

    fireEvent.keyDown(textarea, { key: 'b', ctrlKey: true })
    expect(textarea.value).toBe('**bold text**')

    fireEvent.change(textarea, { target: { value: '1. first' } })
    textarea.setSelectionRange(8, 8)
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(textarea.value).toBe('1. first\n2. ')
  })

  it('hides the toolbar in Preview', () => {
    serveCommentPost()
    renderComposer()

    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(screen.queryByRole('toolbar', { name: 'Formatting' })).toBeNull()
  })

  it('keeps Comment disabled for blank text', () => {
    serveCommentPost()
    const { textarea } = renderComposer()

    fireEvent.change(textarea, { target: { value: ' \n ' } })

    expect(screen.getByRole('button', { name: 'Comment' })).toBeDisabled()
  })
})
