import { useEffect, useState } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { MarkdownEditor } from './MarkdownEditor'
import type { RichTextEditorProps } from './rich-text-editor.types'
import { getLoadedVisualEditor, loadVisualEditor } from './visual-editor-loader'

interface Props extends RichTextEditorProps {
  /**
   * Starts as a plain field and brings in the visual editor when it gets focus, for an editor that's
   * on screen whether or not anyone writes (the comment box), so reading never downloads it.
   */
  loadOnFocus?: boolean
}

/**
 * Writes rich text: what you type looks the way it will read, and a toolbar formats it, so nobody
 * has to know Markdown. `value` and `onChange` carry Markdown, what the API stores.
 */
export function RichTextEditor({ onKeyDown, loadOnFocus = false, ...props }: Props) {
  const [isWanted, setIsWanted] = useState(!loadOnFocus)
  const [Editor, setEditor] = useState(getLoadedVisualEditor)
  // The plain field had the caret when the editor arrived, so the editor takes it.
  const [fieldHasFocus, setFieldHasFocus] = useState(false)

  useEffect(() => {
    if (!isWanted || Editor) return
    let isCurrent = true
    loadVisualEditor().then(
      (component) => {
        if (isCurrent) setEditor(() => component)
      },
      // The chunk couldn't be fetched (a deploy replaced it, the network is down): writing
      // Markdown by hand still works.
      () => {
        if (isCurrent) setEditor(() => MarkdownEditor)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [isWanted, Editor])

  let editor
  if (isWanted && Editor) {
    editor = <Editor {...props} autoFocus={props.autoFocus || fieldHasFocus} />
  } else if (loadOnFocus) {
    // Typing here while the editor loads isn't lost: the editor opens with it.
    editor = (
      <Textarea
        rows={1}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        onFocus={() => {
          setIsWanted(true)
          setFieldHasFocus(true)
        }}
        onBlur={() => {
          setFieldHasFocus(false)
          props.onBlur?.()
        }}
        disabled={props.disabled}
        placeholder={props.placeholder}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        aria-describedby={props['aria-describedby']}
        aria-invalid={props['aria-invalid']}
        className="min-h-9 resize-none"
      />
    )
  } else {
    editor = <EditorSkeleton className={props.className} />
  }

  return <div onKeyDown={onKeyDown}>{editor}</div>
}

/** The editor's frame while its code loads, so the layout doesn't jump. */
function EditorSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className="rounded-lg border border-input">
      <div className="h-8.25 border-b border-border" />
      <div className={cn('min-h-16 px-2.5 py-2', className)} />
    </div>
  )
}
