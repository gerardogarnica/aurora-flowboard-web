import { act, screen, waitFor } from '@testing-library/react'
import type { Editor } from '@tiptap/core'
// Loads the editor's lazy chunk with the test file, instead of on the first test's clock.
import '@/shared/components/VisualEditor'

type EditorElement = HTMLElement & { editor?: Editor }

/**
 * The Tiptap editor behind a `RichTextEditor`. One with `loadOnFocus` starts as a plain field, which
 * this focuses, as a user would, to bring the editor in. jsdom can't type into a contenteditable,
 * so tests edit through the editor's own commands.
 */
export async function findEditor(name: string) {
  let textbox: EditorElement = await screen.findByRole('textbox', { name })
  if (!textbox.editor && textbox instanceof HTMLTextAreaElement) {
    const field = textbox
    act(() => field.focus())
    textbox = await waitFor(() => {
      const element: EditorElement = screen.getByRole('textbox', { name })
      if (!element.editor) throw new Error(`"${name}" isn't a visual editor`)
      return element
    })
  }
  const { editor } = textbox
  if (!editor) throw new Error(`"${name}" isn't a visual editor`)
  return {
    textbox,
    editor,
    /** Replaces the whole text with formatted text, given as Markdown. */
    write: (markdown: string) =>
      act(() => {
        editor.commands.setContent(markdown, { contentType: 'markdown' })
      }),
    /** Selects from one position to another; 1 is the start of the first paragraph. */
    select: (from: number, to: number) =>
      act(() => {
        editor.commands.setTextSelection({ from, to })
      }),
  }
}
