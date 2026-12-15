import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { isModShortcut } from '@/shared/constants/platform'
import { applyMarkdownFormat, continueList, type MarkdownFormat, type TextEdit } from '@/shared/lib/markdown-format'
import { hasRichTextContent } from '@/shared/lib/rich-text'
import { RichTextContent } from './RichTextContent'
import { RichTextToolbar } from './RichTextToolbar'
import { UnderlineTabs, UnderlineTabsPanel } from './UnderlineTabs'
import type { RichTextEditorProps } from './rich-text-editor.types'

type EditorTab = 'write' | 'preview'

const TABS: { value: EditorTab; label: string }[] = [
  { value: 'write', label: 'Write' },
  { value: 'preview', label: 'Preview' },
]

/** Ctrl/⌘ + letter → format, matching the shortcuts `RichTextToolbar` shows. */
const FORMAT_SHORTCUTS: [string, MarkdownFormat][] = [
  ['b', 'bold'],
  ['i', 'italic'],
  ['k', 'link'],
]

interface MarkdownEditorProps extends Omit<RichTextEditorProps, 'onKeyDown'> {
  /** A line above the text: why it's being edited as Markdown. */
  notice?: string
}

/**
 * Replaces part of the textarea's text the way typing would: through `insertText`, so Ctrl/⌘+Z
 * undoes it and the `input` event reaches React. Where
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
 * Edits the Markdown itself: `RichTextEditor`'s fallback for texts `VisualEditor` can't keep intact.
 * A textarea with Write / Preview tabs and the formatting toolbar. The preview renders through
 * `RichTextContent`, the same component that shows the saved text, and never calls the API. The
 * textarea stays mounted while previewing, so the draft, the caret and the undo history are all
 * still there on the way back.
 */
export function MarkdownEditor({
  value,
  onChange,
  onBlur,
  ref,
  autoFocus,
  disabled,
  placeholder,
  className,
  notice,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
}: MarkdownEditorProps) {
  const [tab, setTab] = useState<EditorTab>('write')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  // The preview starts at the textarea's height, so switching tabs doesn't make the layout jump.
  const [previewMinHeight, setPreviewMinHeight] = useState<number>()

  useImperativeHandle(ref, () => ({ focus: () => textareaRef.current?.focus() }), [])

  // Caret at the end: editing a long text is usually a tweak, not a rewrite.
  useEffect(() => {
    const el = textareaRef.current
    if (!autoFocus || !el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [autoFocus])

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
    <>
      {notice && <p className="mb-2 text-xs text-muted-foreground">{notice}</p>}
      <UnderlineTabs
        value={tab}
        onValueChange={handleTabChange}
        tabs={TABS}
        listClassName="mb-2"
        // Always rendered, only hidden in Preview: swapping the aside in and out would remount the
        // tab bar and drop focus from the tab just chosen.
        listAside={
          <div hidden={tab !== 'write'} className="min-w-0">
            <RichTextToolbar onFormat={format} disabled={disabled} className="pb-1" />
          </div>
        }
      >
        {/* Not a Tab stop of its own: the textarea inside already is (Base UI makes panels tabbable). */}
        <UnderlineTabsPanel value="write" keepMounted tabIndex={-1}>
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            onKeyDown={handleTextareaKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={label}
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            className={cn('resize-none text-sm', className)}
          />
        </UnderlineTabsPanel>
        <UnderlineTabsPanel
          value="preview"
          style={{ minHeight: previewMinHeight }}
          className="rounded-lg border border-border px-2.5 py-2 overflow-y-auto max-h-96"
        >
          {hasRichTextContent(value) ? (
            <RichTextContent text={value} className="text-sm" />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing to preview.</p>
          )}
        </UnderlineTabsPanel>
      </UnderlineTabs>
    </>
  )
}
