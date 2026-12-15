import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { apiUrl, server } from '@/test/msw-server'
import { createTestQueryClient, createWrapper } from '@/test/query-wrapper'
import { findEditor } from '@/test/rich-text-editor'
import { WorkItemDescription } from './WorkItemDescription'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

const WORK_ITEM_ID = '11111111-1111-1111-1111-111111111111'
const DESCRIPTION_URL = apiUrl(`/v1/flowboard/work-items/${WORK_ITEM_ID}/description`)

/** Records every PATCH body; any other request fails the test (no handler). */
function serveDescriptionPatch(status = 202) {
  const bodies: unknown[] = []
  server.use(
    http.patch(DESCRIPTION_URL, async ({ request }) => {
      bodies.push(await request.json())
      return new HttpResponse(null, { status })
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

const clickEdit = () => fireEvent.click(screen.getByRole('button', { name: 'Edit description' }))
const saveButton = () => screen.getByRole('button', { name: 'Save' })

function openEditor() {
  clickEdit()
  return findEditor('Description')
}

describe('WorkItemDescription', () => {
  it('renders the saved description as Markdown', () => {
    renderDescription('# Goal\n\n- **one**\n- two')

    expect(screen.getByRole('heading', { name: 'Goal' })).toBeInTheDocument()
    expect(screen.getByText('one').tagName).toBe('STRONG')
  })

  it('edits the text formatted, and saves Markdown once (FLW-59 C1, C4)', async () => {
    const bodies = serveDescriptionPatch()
    renderDescription('## Old\n\ntext')
    const { textbox, write } = await openEditor()

    expect(textbox.querySelector('h2')?.textContent).toBe('Old')
    write('**new** text\n\n1. one\n2. two')
    expect(textbox.querySelector('strong')?.textContent).toBe('new')
    expect(bodies).toEqual([])
    fireEvent.click(saveButton())

    await waitFor(() => expect(bodies).toEqual([{ description: '**new** text\n\n1. one\n2. two' }]))
  })

  it('has nothing to save until the text changes, nor once the change is undone', async () => {
    serveDescriptionPatch()
    // Not how the editor would write it (`- a`), so a careless round trip would count as a change.
    renderDescription('* a\n* b')
    const { editor } = await openEditor()

    expect(saveButton()).toBeDisabled()
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size, '<p>x</p>')
    })
    expect(saveButton()).toBeEnabled()
    act(() => {
      editor.commands.undo()
    })
    expect(saveButton()).toBeDisabled()
  })

  it('opens a text the visual editor would change as Markdown, losing nothing', async () => {
    const bodies = serveDescriptionPatch()
    renderDescription('Press <kbd>Ctrl</kbd>')
    clickEdit()

    expect(await screen.findByText(/opens as Markdown/)).toBeInTheDocument()
    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Description' })
    expect(textarea.value).toBe('Press <kbd>Ctrl</kbd>')

    // Normalized like the API: blank lines off, the first line's indent kept.
    fireEvent.change(textarea, { target: { value: '\n    <kbd>Ctrl</kbd>\n\n**after**  \n' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(screen.getByRole('tabpanel').querySelector('strong')?.textContent).toBe('after')
    fireEvent.click(saveButton())

    await waitFor(() => expect(bodies).toEqual([{ description: '    <kbd>Ctrl</kbd>\n\n**after**' }]))
  })

  it('formats with the toolbar and the keyboard in Markdown too', async () => {
    serveDescriptionPatch()
    renderDescription('<kbd>x</kbd>')
    clickEdit()
    await screen.findByText(/opens as Markdown/)
    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Description' })

    fireEvent.change(textarea, { target: { value: 'ship it' } })
    textarea.setSelectionRange(5, 7)
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }))
    expect(textarea.value).toBe('ship **it**')

    fireEvent.change(textarea, { target: { value: '1. first' } })
    textarea.setSelectionRange(8, 8)
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(textarea.value).toBe('1. first\n2. ')
  })

  it('does not run scripts or event handlers while editing (FLW-59 C3)', async () => {
    serveDescriptionPatch()
    renderDescription('<img src="x" onerror="window.__xss = 1"><script>window.__xss = 2</script>')
    clickEdit()
    await screen.findByRole('textbox', { name: 'Description' })

    expect(document.querySelector('script')).toBeNull()
    expect(document.querySelector('[onerror]')).toBeNull()
    expect((window as unknown as Record<string, unknown>).__xss).toBeUndefined()
  })

  it('cancels with Escape, from the text or the toolbar, without reaching the dialog', async () => {
    const bodies = serveDescriptionPatch()
    const { onOuterKeyDown } = renderDescription('saved')

    for (const escapeFrom of ['text', 'toolbar']) {
      const { textbox, write } = await openEditor()
      write('draft')
      fireEvent.keyDown(escapeFrom === 'text' ? textbox : screen.getByRole('button', { name: 'Bold' }), {
        key: 'Escape',
      })

      expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull()
      expect(screen.getByText('saved')).toBeInTheDocument()
    }
    expect(onOuterKeyDown.mock.calls.filter(([e]) => e.key === 'Escape')).toEqual([])
    expect(bodies).toEqual([])
  })

  it('closes only the link field with Escape', async () => {
    serveDescriptionPatch()
    renderDescription('saved')
    await openEditor()

    fireEvent.click(screen.getByRole('button', { name: 'Link' }))
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Link URL' }), { key: 'Escape' })

    expect(screen.queryByRole('textbox', { name: 'Link URL' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Description' })).toBeInTheDocument()
  })

  it('reopens with the draft when saving fails', async () => {
    serveDescriptionPatch(500)
    renderDescription('saved')
    const { write } = await openEditor()

    write('my **draft**')
    fireEvent.click(saveButton())

    const { textbox } = await findEditor('Description')
    await waitFor(() => expect(textbox.querySelector('strong')?.textContent).toBe('draft'))
  })

  it('refuses to save over the limit without cutting the text', async () => {
    serveDescriptionPatch()
    renderDescription(null)
    const { textbox, write } = await openEditor()

    write('x'.repeat(20001))

    expect(textbox.textContent).toHaveLength(20001)
    expect(screen.getByText(/Too long to save/)).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
  })
})
