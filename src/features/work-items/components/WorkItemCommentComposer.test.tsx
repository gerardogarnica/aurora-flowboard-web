import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { apiUrl, server } from '@/test/msw-server'
import { createTestQueryClient, createWrapper } from '@/test/query-wrapper'
import { findEditor } from '@/test/rich-text-editor'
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

async function renderComposer() {
  const onAdded = vi.fn()
  const Wrapper = createWrapper(createTestQueryClient())
  render(
    <Wrapper>
      <WorkItemCommentComposer workItemId={WORK_ITEM_ID} projectId={PROJECT_ID} onAdded={onAdded} />
    </Wrapper>,
  )
  return { onAdded, ...(await findEditor('Add a comment')) }
}

const button = (name: string) => screen.getByRole('button', { name })

describe('WorkItemCommentComposer', () => {
  it('is a plain field until it gets focus, so reading never loads the editor', async () => {
    serveCommentPost()
    const Wrapper = createWrapper(createTestQueryClient())
    render(
      <Wrapper>
        <WorkItemCommentComposer workItemId={WORK_ITEM_ID} projectId={PROJECT_ID} onAdded={vi.fn()} />
      </Wrapper>,
    )

    expect(screen.getByRole('textbox', { name: 'Add a comment' }).tagName).toBe('TEXTAREA')
    expect(screen.queryByRole('button', { name: 'Bold' })).toBeNull()

    await findEditor('Add a comment')
    expect(button('Bold')).toBeInTheDocument()
  })

  it('keeps what was typed while the editor loaded', async () => {
    const bodies = serveCommentPost()
    const onAdded = vi.fn()
    const Wrapper = createWrapper(createTestQueryClient())
    render(
      <Wrapper>
        <WorkItemCommentComposer workItemId={WORK_ITEM_ID} projectId={PROJECT_ID} onAdded={onAdded} />
      </Wrapper>,
    )

    const field = screen.getByRole('textbox', { name: 'Add a comment' })
    fireEvent.change(field, { target: { value: 'quick **note**' } })
    const { textbox } = await findEditor('Add a comment')

    expect(textbox.querySelector('strong')?.textContent).toBe('note')
    fireEvent.click(button('Comment'))
    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: 'quick **note**' }])
  })

  it('shows the comment formatted as it is written, without publishing it (FLW-59 C2)', async () => {
    const bodies = serveCommentPost()
    const { textbox, write } = await renderComposer()

    write('- [x] done\n\n`code`')

    expect(textbox.querySelector('input[type="checkbox"]')).not.toBeNull()
    expect(textbox.querySelector('code')?.textContent).toBe('code')
    expect(screen.queryByRole('tab')).toBeNull()
    expect(bodies).toEqual([])
  })

  it('publishes the Markdown once, then clears', async () => {
    const bodies = serveCommentPost()
    const { onAdded, write } = await renderComposer()

    write('**hi**')
    fireEvent.click(button('Comment'))

    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: '**hi**' }])
    const fresh = await findEditor('Add a comment')
    expect(fresh.textbox.textContent).toBe('')
    expect(button('Comment')).toBeDisabled()
  })

  it('formats the selection from the toolbar, which shows what is active', async () => {
    const bodies = serveCommentPost()
    const { onAdded, write, select } = await renderComposer()

    write('ship it')
    select(6, 8)
    expect(button('Bold')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button('Bold'))

    expect(button('Bold')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button('Comment'))
    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: 'ship **it**' }])
  })

  it('links the selected text, asking only for the address', async () => {
    const bodies = serveCommentPost()
    const { onAdded, textbox, write, select } = await renderComposer()

    write('see docs')
    select(5, 9)
    fireEvent.keyDown(textbox, { key: 'k', ctrlKey: true })
    const url = screen.getByRole('textbox', { name: 'Link URL' })
    fireEvent.change(url, { target: { value: 'javascript:alert(1)' } })
    fireEvent.keyDown(url, { key: 'Enter' })
    expect(screen.getByText('Enter a web or email address.')).toBeInTheDocument()

    fireEvent.change(url, { target: { value: 'example.com' } })
    fireEvent.keyDown(url, { key: 'Enter' })

    expect(screen.queryByRole('textbox', { name: 'Link URL' })).toBeNull()
    fireEvent.click(button('Comment'))
    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: 'see [docs](https://example.com)' }])
  })

  it('offers the table actions only inside a table', async () => {
    serveCommentPost()
    const { textbox } = await renderComposer()

    expect(screen.queryByRole('button', { name: 'Add column' })).toBeNull()
    fireEvent.click(button('Table'))
    expect(textbox.querySelectorAll('th')).toHaveLength(2)
    fireEvent.click(button('Add column'))
    expect(textbox.querySelectorAll('th')).toHaveLength(3)
    fireEvent.click(button('Delete table'))
    expect(textbox.querySelector('table')).toBeNull()
  })

  it('submits with Ctrl+Enter instead of breaking the line', async () => {
    const bodies = serveCommentPost()
    const { onAdded, textbox, write } = await renderComposer()

    write('done')
    fireEvent.keyDown(textbox, { key: 'Enter', ctrlKey: true })

    await waitFor(() => expect(onAdded).toHaveBeenCalledOnce())
    expect(bodies).toEqual([{ content: 'done' }])
  })

  it('refuses a blank comment and one over the limit, without cutting it', async () => {
    serveCommentPost()
    const { textbox, write } = await renderComposer()

    write('x'.repeat(4001))
    expect(textbox.textContent).toHaveLength(4001)
    expect(screen.getByText(/Too long to send/)).toBeInTheDocument()
    expect(button('Comment')).toBeDisabled()

    write('x')
    expect(button('Comment')).toBeEnabled()
    write('')
    expect(button('Comment')).toBeDisabled()
  })
})
