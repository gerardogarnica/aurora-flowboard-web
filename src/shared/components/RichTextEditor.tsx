import { useRef, useState, type ComponentProps, type KeyboardEvent, type KeyboardEventHandler, type Ref } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { isModShortcut } from '@/shared/constants/platform'
import { applyMarkdownFormat, continueList, type MarkdownFormat, type TextEdit } from '@/shared/lib/markdown-format'
import { hasRichTextContent } from '@/shared/lib/rich-text'
import { MarkdownToolbar } from './MarkdownToolbar'
import { RichTextContent } from './RichTextContent'
import { UnderlineTabs, UnderlineTabsPanel } from './UnderlineTabs'

type EditorTab = 'write' | 'preview'

const TABS: { value: EditorTab; label: string }[] = [
  { value: 'write', label: 'Write' },
  { value: 'preview', label: 'Preview' },
]

/** Ctrl/⌘ + letter → format, matching the shortcuts `MarkdownToolbar` shows. */
const FORMAT_SHORTCUTS: [string, MarkdownFormat][] = [
  ['b', 'bold'],
  ['i', 'italic'],
  ['k', 'link'],
]

interface RichTextEditorProps extends Omit<ComponentProps<typeof Textarea>, 'onKeyDown'> {
  /** The text being written: what the Preview tab renders. */
  previewSource: string
  /**
   * Keys from anywhere in the editor — the textarea, the toolbar *and* the Write/Preview tabs —
   * so Escape and Ctrl/⌘+Enter keep working while the preview has focus.
   */
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>
  /** Classes for the wrapper. `className` styles the textarea, like on `Textarea`. */
  wrapperClassName?: string
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

/**
 * Replaces part of the textarea's text the way typing would: through `insertText`, so Ctrl/⌘+Z
 * undoes it and the `input` event reaches React (and react-hook-form's `register`). Where
 * `execCommand` isn't available (jsdom), `setRangeText` plus an `input` event; React still sees
 * the change, because `setRangeText` bypasses the value setter its change tracking hooks.
 */
function applyEdit(textarea: HTMLTextAreaElement, edit: TextEdit) {
  textarea.focus()
  textarea.setSelectionRange(edit.start, edit.end)
  if (edit.start !== edit.end || edit.text) {
    if (!insertAsTyped(edit.text)) {
      textarea.setRangeText(edit.text, edit.start, edit.end, 'end')
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }
  textarea.setSelectionRange(edit.selectionStart, edit.selectionEnd)
}

/** `insertText` over the focused field's selection (`delete` for no text); false if unsupported. */
function insertAsTyped(text: string): boolean {
  try {
    if (typeof document.execCommand !== 'function') return false
    return text ? document.execCommand('insertText', false, text) : document.execCommand('delete')
  } catch {
    return false
  }
}

function selectionOf(textarea: HTMLTextAreaElement) {
  return { value: textarea.value, selectionStart: textarea.selectionStart, selectionEnd: textarea.selectionEnd }
}

/**
 * A Markdown textarea with a Write / Preview tab pair and a formatting toolbar, so nobody has to
 * know the syntax. The preview renders through `RichTextContent`, the same component that shows
 * the saved text, and never calls the API. The textarea stays mounted while previewing, so the
 * draft, the caret and the undo history are all still there on the way back.
 */
export function RichTextEditor({
  previewSource,
  onKeyDown,
  wrapperClassName,
  className,
  ref,
  ...textareaProps
}: RichTextEditorProps) {
  const [tab, setTab] = useState<EditorTab>('write')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  // The preview starts at the textarea's height, so switching tabs doesn't make the layout jump.
  const [previewMinHeight, setPreviewMinHeight] = useState<number>()

  function handleTabChange(next: EditorTab) {
    if (next === 'preview') setPreviewMinHeight(textareaRef.current?.offsetHeight)
    setTab(next)
    if (next === 'write') requestAnimationFrame(() => textareaRef.current?.focus())
  }

  function format(markdownFormat: MarkdownFormat) {
    const textarea = textareaRef.current
    if (!textarea || textarea.disabled || textarea.readOnly) return
    applyEdit(textarea, applyMarkdownFormat(markdownFormat, selectionOf(textarea)))
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    const shortcut = FORMAT_SHORTCUTS.find(([key]) => isModShortcut(e, key))
    if (shortcut) {
      e.preventDefault()
      format(shortcut[1])
      return
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing) {
      const edit = continueList(selectionOf(e.currentTarget))
      if (edit) {
        e.preventDefault()
        applyEdit(e.currentTarget, edit)
      }
    }
  }

  return (
    <div onKeyDown={onKeyDown} className={wrapperClassName}>
      <UnderlineTabs
        value={tab}
        onValueChange={handleTabChange}
        tabs={TABS}
        listClassName="mb-2"
        // Always rendered, only hidden in Preview: swapping the aside in and out would remount the
        // tab bar and drop focus from the tab just chosen.
        listAside={
          <div hidden={tab !== 'write'} className="min-w-0">
            <MarkdownToolbar onFormat={format} disabled={textareaProps.disabled} />
          </div>
        }
      >
        {/* Not a Tab stop of its own: the textarea inside already is (Base UI makes panels tabbable). */}
        <UnderlineTabsPanel value="write" keepMounted tabIndex={-1}>
          <Textarea
            {...textareaProps}
            ref={(el) => {
              textareaRef.current = el
              assignRef(ref, el)
            }}
            className={className}
            onKeyDown={handleTextareaKeyDown}
          />
        </UnderlineTabsPanel>
        <UnderlineTabsPanel
          value="preview"
          style={{ minHeight: previewMinHeight }}
          className="rounded-lg border border-border px-2.5 py-2 overflow-y-auto max-h-96"
        >
          {hasRichTextContent(previewSource) ? (
            <RichTextContent text={previewSource} className="text-sm" />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing to preview.</p>
          )}
        </UnderlineTabsPanel>
      </UnderlineTabs>
    </div>
  )
}
