import { cn } from '@/lib/utils'
import { COMMENT_COUNTER_THRESHOLD, COMMENT_MAX_LENGTH } from '../schemas/work-item-comment.schema'

/** Invisible for everyday comments; appears only when the text nears the 4,000 limit. */
export function CommentCharCounter({ length }: { length: number }) {
  if (length < COMMENT_COUNTER_THRESHOLD) return null

  const isOverLimit = length > COMMENT_MAX_LENGTH

  return (
    <span
      aria-live="polite"
      className={cn('text-xs tabular-nums', isOverLimit ? 'text-destructive' : 'text-muted-foreground')}
    >
      {isOverLimit && 'Too long to send · '}
      {length.toLocaleString('en-US')} / {COMMENT_MAX_LENGTH.toLocaleString('en-US')}
    </span>
  )
}
