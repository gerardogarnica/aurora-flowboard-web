import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { RichTextContent } from '@/shared/components/RichTextContent'
import { RichTextEditor } from '@/shared/components/RichTextEditor'
import { SUBMIT_SHORTCUT_LABEL, isSubmitShortcut } from '@/shared/constants/platform'
import { hasRichTextContent, normalizeRichText } from '@/shared/lib/rich-text'
import { useUpdateWorkItemDescription } from '../hooks/useUpdateWorkItemDescription'
import { WORK_ITEM_DESCRIPTION_MAX_LENGTH } from '../constants/work-item-display'
import {
  workItemDescriptionSchema,
  type WorkItemDescriptionFormValues,
} from '../schemas/work-item.schema'

function DescriptionEditor({
  initialText,
  savedText,
  onSave,
  onCancel,
}: {
  /** What the editor opens with: the saved text, or a draft whose save just failed. */
  initialText: string
  /** The description as stored, to tell whether anything changed. */
  savedText: string
  onSave: (text: string) => void
  onCancel: () => void
}) {
  const counterId = useId()
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const { register, handleSubmit, control } = useForm<WorkItemDescriptionFormValues>({
    resolver: zodResolver(workItemDescriptionSchema),
    mode: 'onChange',
    defaultValues: { description: initialText },
  })
  const { ref: registerRef, ...descriptionField } = register('description')

  const description = useWatch({ control, name: 'description' })
  const isOverLimit = description.length > WORK_ITEM_DESCRIPTION_MAX_LENGTH
  const canSave =
    workItemDescriptionSchema.safeParse({ description }).success &&
    normalizeRichText(description) !== normalizeRichText(savedText)

  const save = handleSubmit(({ description }) => onSave(description))

  // Caret at the end: editing a long text is usually a tweak, not a rewrite.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (canSave) save()
      }}
      className="flex flex-col gap-2"
    >
      <RichTextEditor
        {...descriptionField}
        ref={(el) => {
          registerRef(el)
          textareaRef.current = el
        }}
        previewSource={description}
        aria-label="Description"
        placeholder="Add a description… Markdown supported"
        aria-invalid={isOverLimit || undefined}
        aria-describedby={counterId}
        onKeyDown={(e) => {
          if (isSubmitShortcut(e)) {
            e.preventDefault()
            if (canSave) save()
          } else if (e.key === 'Escape') {
            // Keep Escape from also closing the work item modal around us — from the Preview
            // tab too, where a closed modal would take the unsaved draft with it.
            e.preventDefault()
            e.stopPropagation()
            onCancel()
          }
        }}
        className="min-h-32 max-h-64 text-sm resize-none"
      />
      <div className="flex items-center justify-end gap-3">
        {/* Typing is never blocked: over the limit the counter turns red and Save is refused,
            so nothing the user wrote is cut off. */}
        <span
          id={counterId}
          aria-live="polite"
          className={cn('text-xs tabular-nums', isOverLimit ? 'text-destructive' : 'text-muted-foreground')}
        >
          {isOverLimit && 'Too long to save · '}
          {description.length.toLocaleString('en-US')}/{WORK_ITEM_DESCRIPTION_MAX_LENGTH.toLocaleString('en-US')}
        </span>
        <span className="text-xs text-muted-foreground/70">{SUBMIT_SHORTCUT_LABEL} to save · Esc to cancel</span>
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!canSave}>
          Save
        </Button>
      </div>
    </form>
  )
}

/**
 * The work item's description: rendered Markdown, edited with a Write / Preview editor that only
 * saves on Save or Ctrl/⌘+Enter. Each save is one PATCH, so one change-log entry.
 */
export function WorkItemDescription({
  workItemId,
  code,
  description,
  canEdit,
}: {
  workItemId: string
  code: string
  description: string | null
  canEdit: boolean
}) {
  const mutation = useUpdateWorkItemDescription(workItemId, code)
  // null while reading; otherwise the text the editor opens with.
  const [editorText, setEditorText] = useState<string | null>(null)
  const refocusEditButton = useRef(false)
  const headingId = useId()
  const saved = description ?? ''
  const isEditing = editorText !== null

  function startEditing() {
    setEditorText(saved)
  }

  function stopEditing() {
    refocusEditButton.current = true
    setEditorText(null)
  }

  function handleSave(text: string) {
    // Optimistic: the editor closes now. A failure has already rolled back and toasted (with
    // the API's message, e.g. the length limit), and reopens the editor with the draft.
    stopEditing()
    mutation.mutateAsync(normalizeRichText(text)).catch(() => setEditorText(text))
  }

  // Focus the button as it mounts, inside React's commit: later loses to the Dialog's focus
  // manager (see InlineEditText).
  function attachEditButton(el: HTMLButtonElement | null) {
    if (el && refocusEditButton.current) {
      refocusEditButton.current = false
      el.focus()
    }
  }

  // Pointer shortcut into the editor. Links stay links, and selecting text to copy it doesn't
  // open the editor. Keyboard users have the Edit button.
  function handleContentClick(e: MouseEvent<HTMLDivElement>) {
    if (!canEdit) return
    if ((e.target as HTMLElement).closest('a')) return
    if (window.getSelection()?.toString()) return
    startEditing()
  }

  const hasContent = hasRichTextContent(saved)

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 min-h-6">
        <h3 id={headingId} className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Description
        </h3>
        {canEdit && !isEditing && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    ref={attachEditButton}
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Edit description"
                    className="text-muted-foreground"
                    onClick={startEditing}
                  />
                }
              >
                <Pencil className="w-3.5 h-3.5" />
              </TooltipTrigger>
              <TooltipContent>Edit description</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {isEditing ? (
        <DescriptionEditor initialText={editorText} savedText={saved} onSave={handleSave} onCancel={stopEditing} />
      ) : (
        <div
          onClick={handleContentClick}
          className={cn(canEdit && '-mx-1 px-1 rounded-md cursor-text hover:bg-muted/50 transition-colors')}
        >
          {hasContent ? (
            <RichTextContent text={saved} className="text-sm" />
          ) : (
            <p className="text-sm text-muted-foreground">No description provided.</p>
          )}
        </div>
      )}
    </section>
  )
}
