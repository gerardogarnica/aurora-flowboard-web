import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { apiUrl, server } from '@/test/msw-server'
import { createTestQueryClient, createWrapper } from '@/test/query-wrapper'
import { WorkItemDescription } from './WorkItemDescription'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

const WORK_ITEM_ID = '11111111-1111-1111-1111-111111111111'
const DESCRIPTION_URL = apiUrl(`/v1/flowboard/work-items/${WORK_ITEM_ID}/description`)

/** Records every PATCH body; any other request fails the test (no handler). */
function serveDescriptionPatch() {
  const bodies: unknown[] = []
  server.use(
    http.patch(DESCRIPTION_URL, async ({ request }) => {
      bodies.push(await request.json())
      return new HttpResponse(null, { status: 202 })
    }),
  )
  return bodies
}

function renderDescription(description: string | null, onOuterKeyDown = vi.fn()) {
  const Wrapper = createWrapper(createTestQueryClient())
  render(
    <Wrapper>
      {/* Stands in for the work-item Dialog: Escape must not reach it. */}
      <div onKeyDown={onOuterKeyDown}>
        <WorkItemDescription workItemId={WORK_ITEM_ID} code="FLW-1" description={description} canEdit />
      </div>
    </Wrapper>,
  )
  return { onOuterKeyDown }
}

function openEditor() {
  fireEvent.click(screen.getByRole('button', { name: 'Edit description' }))
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Description' })
}

const previewPanel = () => screen.getByRole('tabpanel')

describe('WorkItemDescription', () => {
  it('renders the saved description as Markdown', () => {
    renderDescription('# Goal\n\n- **one**\n- two')

    expect(screen.getByRole('heading', { name: 'Goal' })).toBeInTheDocument()
    expect(screen.getByText('one').tagName).toBe('STRONG')
  })

  it('previews without saving, and the draft is intact back on Write (FLW-59 C1, C4)', async () => {
    const bodies = serveDescriptionPatch()
    renderDescription('old')
    const textarea = openEditor()

    fireEvent.change(textarea, { target: { value: '**new** text' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))

    expect(previewPanel().querySelector('strong')?.textContent).toBe('new')
    fireEvent.click(screen.getByRole('tab', { name: 'Write' }))
    expect(textarea.value).toBe('**new** text')
    expect(bodies).toEqual([])
  })

  it('saves once, normalized like the API, keeping a first-line indent (FLW-59 C4)', async () => {
    const bodies = serveDescriptionPatch()
    renderDescription('old')
    const textarea = openEditor()

    fireEvent.change(textarea, { target: { value: '\n    code block\n\nafter  \n' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(bodies).toEqual([{ description: '    code block\n\nafter' }]))
  })

  it('does not run scripts or event handlers in the preview (FLW-59 C3)', () => {
    serveDescriptionPatch()
    renderDescription(null)
    const textarea = openEditor()
    const win = window as unknown as Record<string, unknown>

    fireEvent.change(textarea, {
      target: { value: '<img src="x" onerror="window.__xss = 1"><script>window.__xss = 2</script>' },
    })
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))

    const panel = previewPanel()
    expect(panel.querySelector('script')).toBeNull()
    expect(panel.querySelector('img')?.hasAttribute('onerror')).toBe(false)
    expect(win.__xss).toBeUndefined()
  })

  it('cancels with Escape from the Preview tab without reaching the dialog', () => {
    const bodies = serveDescriptionPatch()
    const { onOuterKeyDown } = renderDescription('saved')
    const textarea = openEditor()

    fireEvent.change(textarea, { target: { value: 'draft' } })
    const previewTab = screen.getByRole('tab', { name: 'Preview' })
    fireEvent.click(previewTab)
    fireEvent.keyDown(previewTab, { key: 'Escape' })

    expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull()
    expect(screen.getByText('saved')).toBeInTheDocument()
    expect(onOuterKeyDown).not.toHaveBeenCalled()
    expect(bodies).toEqual([])
  })

  it('refuses to save over the limit without cutting the text', () => {
    serveDescriptionPatch()
    renderDescription(null)
    const textarea = openEditor()

    fireEvent.change(textarea, { target: { value: 'x'.repeat(20001) } })

    expect(textarea.value).toHaveLength(20001)
    expect(screen.getByText(/Too long to save/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
