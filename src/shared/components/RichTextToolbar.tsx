import { Fragment, useRef, useState, type KeyboardEvent } from 'react'
import {
  Bold,
  Code,
  Heading,
  Italic,
  Link,
  List,
  ListOrdered,
  ListTodo,
  SquareCode,
  Strikethrough,
  Table,
  TextQuote,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { IS_MAC, modShortcutLabel } from '@/shared/constants/platform'
import type { MarkdownFormat } from '@/shared/lib/markdown-format'

interface ToolbarAction {
  format: MarkdownFormat
  label: string
  icon: LucideIcon
  /** The Ctrl/⌘ letter the editors bind to it, shown in the tooltip. */
  shortcut?: string
}

const GROUPS: ToolbarAction[][] = [
  [
    { format: 'heading', label: 'Heading', icon: Heading },
    { format: 'bold', label: 'Bold', icon: Bold, shortcut: 'b' },
    { format: 'italic', label: 'Italic', icon: Italic, shortcut: 'i' },
    { format: 'strikethrough', label: 'Strikethrough', icon: Strikethrough },
  ],
  [
    { format: 'quote', label: 'Quote', icon: TextQuote },
    { format: 'code', label: 'Code', icon: Code },
    { format: 'codeBlock', label: 'Code block', icon: SquareCode },
    { format: 'link', label: 'Link', icon: Link, shortcut: 'k' },
  ],
  [
    { format: 'bulletList', label: 'Bulleted list', icon: List },
    { format: 'numberedList', label: 'Numbered list', icon: ListOrdered },
    { format: 'taskList', label: 'Task list', icon: ListTodo },
    { format: 'table', label: 'Table', icon: Table },
  ],
]

const ACTION_COUNT = GROUPS.flat().length
/** Index of each group's first button among all of them. */
const GROUP_OFFSETS = GROUPS.map((_, i) => GROUPS.slice(0, i).flat().length)

interface RichTextToolbarProps {
  onFormat: (format: MarkdownFormat) => void
  /** The formats at the caret, shown pressed. Omit where that isn't known (plain Markdown). */
  activeFormats?: MarkdownFormat[]
  disabled?: boolean
  className?: string
}

/**
 * Formatting buttons for the rich text editors, so people can format without knowing Markdown. It's one
 * Tab stop (a roving tabindex: arrows, Home and End move between buttons), and the buttons don't
 * take focus on click, so the text keeps its selection.
 */
export function RichTextToolbar({ onFormat, activeFormats, disabled, className }: RichTextToolbarProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])

  function moveFocus(index: number) {
    const next = (index + ACTION_COUNT) % ACTION_COUNT
    setActiveIndex(next)
    buttonsRef.current[next]?.focus()
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowRight: activeIndex + 1,
      ArrowLeft: activeIndex - 1,
      Home: 0,
      End: ACTION_COUNT - 1,
    }
    if (e.key in moves) {
      e.preventDefault()
      moveFocus(moves[e.key])
    }
  }

  return (
    <TooltipProvider>
      <div
        role="toolbar"
        aria-label="Formatting"
        onKeyDown={handleKeyDown}
        className={cn('flex items-center gap-0.5 overflow-x-auto', className)}
      >
        {GROUPS.map((group, groupIndex) => (
          <Fragment key={group[0].format}>
            {groupIndex > 0 && <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-border" />}
            {group.map(({ format, label, icon: Icon, shortcut }, i) => {
              const buttonIndex = GROUP_OFFSETS[groupIndex] + i
              const hint = shortcut ? `${label} (${modShortcutLabel(shortcut)})` : label
              return (
                <Tooltip key={format}>
                  <TooltipTrigger
                    render={
                      <Button
                        ref={(el) => {
                          buttonsRef.current[buttonIndex] = el
                        }}
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={label}
                        aria-pressed={activeFormats?.includes(format)}
                        aria-keyshortcuts={shortcut ? `${IS_MAC ? 'Meta' : 'Control'}+${shortcut.toUpperCase()}` : undefined}
                        tabIndex={buttonIndex === activeIndex ? 0 : -1}
                        disabled={disabled}
                        className="text-muted-foreground hover:text-foreground aria-pressed:bg-primary/10 aria-pressed:text-primary"
                        // Keep focus (and the selection) in the text on click.
                        onMouseDown={(e) => e.preventDefault()}
                        onFocus={() => setActiveIndex(buttonIndex)}
                        onClick={() => onFormat(format)}
                      />
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>{hint}</TooltipContent>
                </Tooltip>
              )
            })}
          </Fragment>
        ))}
      </div>
    </TooltipProvider>
  )
}
