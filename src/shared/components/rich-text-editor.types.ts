import type { KeyboardEventHandler, Ref } from 'react'

export interface RichTextEditorHandle {
  focus: () => void
}

/** `RichTextEditor`'s props, which its two editors (`VisualEditor`, `MarkdownEditor`) also take. */
export interface RichTextEditorProps {
  /**
   * The Markdown. Read when the editor mounts and reported through `onChange` from then on; to load
   * a different text (clearing a form after submitting), remount the editor with a new `key`.
   */
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  /** Keys from anywhere in the editor, toolbar included, so Escape and Ctrl/⌘+Enter always work. */
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>
  ref?: Ref<RichTextEditorHandle>
  /** Start with the caret at the end of the text. */
  autoFocus?: boolean
  disabled?: boolean
  placeholder?: string
  /** Classes for the text area: its height. */
  className?: string
  'aria-label'?: string
  /** The id of the field's `<Label>`. `htmlFor` can't point at the editor: it isn't a form control. */
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}
