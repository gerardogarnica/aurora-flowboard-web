import { useEffect, useId, useImperativeHandle, useMemo, useState, type KeyboardEvent } from 'react'
import type { Editor } from '@tiptap/core'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { isModShortcut, isSubmitShortcut } from '@/shared/constants/platform'
import type { MarkdownFormat } from '@/shared/lib/markdown-format'
import {
  PASTE_RULES,
  createEditorExtensions,
  getEditorMarkdown,
  toLinkUrl,
  toVisualMarkdown,
  toggleCodeBlock,
} from '@/shared/lib/visual-editor'
import { MarkdownEditor } from './MarkdownEditor'
import { RichTextToolbar } from './RichTextToolbar'
import type { RichTextEditorProps } from './rich-text-editor.types'

/**
 * Edits Markdown as formatted text. A text it couldn't save back unchanged (see `toVisualMarkdown`)
 * opens as Markdown instead, so opening and saving never loses anything.
 */
export function VisualEditor(props: RichTextEditorProps) {
  // Decided once, with the text it opens with.
  const [initialMarkdown] = useState(() => toVisualMarkdown(props.value))

  if (initialMarkdown === null) {
    return (
      <MarkdownEditor
        {...props}
        notice="This text uses formatting the visual editor can't keep, so it opens as Markdown."
      />
    )
  }
  return <TiptapEditor {...props} initialMarkdown={initialMarkdown} />
}

interface TiptapEditorProps extends RichTextEditorProps {
  /** `value` as the editor writes it: equivalent Markdown, not always the same characters. */
  initialMarkdown: string
}

function TiptapEditor({
  value,
  initialMarkdown,
  onChange,
  onBlur,
  ref,
  autoFocus = false,
  disabled = false,
  placeholder,
  className,
  'aria-label': label,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
}: TiptapEditorProps) {
  const [initialValue] = useState(value)
  const [extensions] = useState(() => createEditorExtensions(placeholder))
  const [isLinkOpen, setIsLinkOpen] = useState(false)

  const editorProps = useMemo(
    () => ({
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        ...(label && { 'aria-label': label }),
        ...(labelledBy && { 'aria-labelledby': labelledBy }),
        ...(describedBy && { 'aria-describedby': describedBy }),
        ...(placeholder && { 'aria-placeholder': placeholder }),
        ...(invalid && { 'aria-invalid': 'true' }),
        ...(disabled && { 'aria-disabled': 'true' }),
        class: cn('rich-text min-h-16 overflow-y-auto px-2.5 py-2 text-sm outline-none', className),
      },
      // True claims the key from Tiptap. It still reaches `RichTextEditor`'s onKeyDown.
      handleKeyDown: (_view: unknown, e: globalThis.KeyboardEvent) => {
        if (isModShortcut(e, 'k')) {
          setIsLinkOpen(true)
          return true
        }
        // Tiptap would insert a line break; here it submits.
        return isSubmitShortcut(e)
      },
    }),
    [label, labelledBy, describedBy, placeholder, invalid, disabled, className],
  )

  const editor = useEditor({
    extensions,
    content: initialValue,
    contentType: 'markdown',
    autofocus: autoFocus ? 'end' : false,
    editable: !disabled,
    enablePasteRules: PASTE_RULES,
    editorProps,
    onUpdate: ({ editor }) => {
      const markdown = getEditorMarkdown(editor)
      // Back where it started: report the text as it came, so an undone edit is no edit.
      onChange(markdown === initialMarkdown ? initialValue : markdown)
    },
    onBlur: () => onBlur?.(),
  })

  // `useEditor` only reads `editable` when it creates the editor.
  useEffect(() => {
    editor.setEditable(!disabled, false)
  }, [editor, disabled])

  useImperativeHandle(ref, () => ({ focus: () => void editor.commands.focus('end') }), [editor])

  const activeFormats = useEditorState({ editor, selector: ({ editor }) => formatsAt(editor) })
  const isInTable = activeFormats.includes('table')

  function format(markdownFormat: MarkdownFormat) {
    if (markdownFormat === 'link') setIsLinkOpen((open) => !open)
    else applyFormat(editor, markdownFormat)
  }

  return (
    <div
      className={cn(
        'rounded-lg border border-input transition-colors dark:bg-input/30',
        'has-[[contenteditable]:focus]:border-ring has-[[contenteditable]:focus]:ring-3 has-[[contenteditable]:focus]:ring-ring/50',
        invalid && 'border-destructive ring-3 ring-destructive/20',
        disabled && 'opacity-50',
      )}
    >
      <RichTextToolbar
        onFormat={format}
        activeFormats={activeFormats}
        disabled={disabled}
        className="border-b border-border p-1"
      />
      {isLinkOpen && !disabled && <LinkField editor={editor} onClose={() => setIsLinkOpen(false)} />}
      {isInTable && !disabled && <TableActions editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}

function formatsAt(editor: Editor): MarkdownFormat[] {
  const formats: [MarkdownFormat, boolean][] = [
    ['heading', editor.isActive('heading')],
    ['bold', editor.isActive('bold')],
    ['italic', editor.isActive('italic')],
    ['strikethrough', editor.isActive('strike')],
    ['quote', editor.isActive('blockquote')],
    ['code', editor.isActive('code')],
    ['codeBlock', editor.isActive('codeBlock')],
    ['link', editor.isActive('link')],
    ['bulletList', editor.isActive('bulletList')],
    ['numberedList', editor.isActive('orderedList')],
    ['taskList', editor.isActive('taskList')],
    ['table', editor.isActive('table')],
  ]
  return formats.filter(([, isActive]) => isActive).map(([format]) => format)
}

function applyFormat(editor: Editor, format: Exclude<MarkdownFormat, 'link'>) {
  const chain = editor.chain().focus()
  switch (format) {
    case 'heading':
      // Any level counts: the button also takes off a heading that came from pasted text.
      return editor.isActive('heading') ? chain.setParagraph().run() : chain.setHeading({ level: 3 }).run()
    case 'bold':
      return chain.toggleBold().run()
    case 'italic':
      return chain.toggleItalic().run()
    case 'strikethrough':
      return chain.toggleStrike().run()
    case 'quote':
      return chain.toggleBlockquote().run()
    case 'code':
      return chain.toggleCode().run()
    case 'codeBlock':
      return toggleCodeBlock(editor)
    case 'bulletList':
      return chain.toggleBulletList().run()
    case 'numberedList':
      return chain.toggleOrderedList().run()
    case 'taskList':
      return chain.toggleTaskList().run()
    case 'table':
      // Not inside another: Markdown can't nest them. The table's own buttons are showing.
      return editor.isActive('table') || chain.insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()
  }
}

/** The selected text's link: type a URL to set it, clear it to remove it. */
function LinkField({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const errorId = useId()
  const [url, setUrl] = useState<string>(() => editor.getAttributes('link').href ?? '')
  const [isInvalid, setIsInvalid] = useState(false)
  const isEditing = editor.isActive('link')

  function close() {
    // Before the field unmounts, and not with the focus command, which waits a frame: a Dialog takes
    // the focus for itself the moment the focused field disappears.
    editor.view.focus()
    onClose()
  }

  function removeLink() {
    editor.chain().extendMarkRange('link').unsetLink().run()
    close()
  }

  function apply() {
    if (!url.trim()) {
      removeLink()
      return
    }
    const href = toLinkUrl(url)
    if (!href) {
      setIsInvalid(true)
      return
    }
    if (editor.state.selection.empty && !editor.isActive('link')) {
      editor.commands.insertContent({ type: 'text', text: url.trim(), marks: [{ type: 'link', attrs: { href } }] })
    } else {
      // Caret after the link, so what's typed next doesn't replace it.
      editor
        .chain()
        .extendMarkRange('link')
        .setLink({ href })
        .command(({ tr, commands }) => commands.setTextSelection(tr.selection.to))
        .run()
    }
    close()
  }

  function handleKeyDown(e: KeyboardEvent) {
    // Enter and Escape are about the link, not about the form or dialog around the editor.
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault()
      e.stopPropagation()
      apply()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    }
  }

  return (
    <div
      role="group"
      aria-label="Link"
      onKeyDown={handleKeyDown}
      className="flex flex-wrap items-center gap-1.5 border-b border-border p-1.5"
    >
      <Input
        autoFocus
        value={url}
        onChange={(e) => {
          setUrl(e.target.value)
          setIsInvalid(false)
        }}
        inputMode="url"
        placeholder="https://example.com"
        aria-label="Link URL"
        aria-invalid={isInvalid || undefined}
        aria-describedby={isInvalid ? errorId : undefined}
        className="h-7 min-w-40 flex-1 text-xs"
      />
      <Button type="button" size="xs" onClick={apply}>
        {isEditing ? 'Update' : 'Add link'}
      </Button>
      {isEditing && (
        <Button type="button" variant="outline" size="xs" onClick={removeLink}>
          Remove
        </Button>
      )}
      <Button type="button" variant="ghost" size="xs" onClick={close}>
        Cancel
      </Button>
      {isInvalid && (
        <p id={errorId} className="w-full text-xs text-destructive">
          Enter a web or email address.
        </p>
      )}
    </div>
  )
}

const TABLE_ACTIONS: { label: string; run: (editor: Editor) => boolean }[] = [
  { label: 'Add row', run: (editor) => editor.chain().focus().addRowAfter().run() },
  { label: 'Add column', run: (editor) => editor.chain().focus().addColumnAfter().run() },
  { label: 'Delete row', run: (editor) => editor.chain().focus().deleteRow().run() },
  { label: 'Delete column', run: (editor) => editor.chain().focus().deleteColumn().run() },
  { label: 'Delete table', run: (editor) => editor.chain().focus().deleteTable().run() },
]

/** Shown while the caret is in a table: the only way to change its shape. */
function TableActions({ editor }: { editor: Editor }) {
  return (
    <div role="group" aria-label="Table" className="flex items-center gap-0.5 overflow-x-auto border-b border-border p-1">
      {TABLE_ACTIONS.map(({ label, run }) => (
        <Button
          key={label}
          type="button"
          variant="ghost"
          size="xs"
          className="text-muted-foreground hover:text-foreground"
          // Keep focus (and the caret) in the table on click.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run(editor)}
        >
          {label}
        </Button>
      ))}
    </div>
  )
}
