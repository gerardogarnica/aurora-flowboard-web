import { z } from 'zod'
import { hasRichTextContent } from '@/shared/lib/rich-text'

/** The API's Comment.MaxContentLength. */
export const COMMENT_MAX_LENGTH = 4000

/** The character counter stays hidden until a comment gets this close to the limit. */
export const COMMENT_COUNTER_THRESHOLD = 3600

// Markdown: the content is never trimmed (a first-line indent is a code block). Submitting sends
// it through `normalizeRichText`, the API's own normalization.
export const workItemCommentSchema = z.object({
  content: z
    .string()
    .max(COMMENT_MAX_LENGTH, `Comment must be at most ${COMMENT_MAX_LENGTH} characters`)
    .refine(hasRichTextContent, 'Comment cannot be empty'),
})

/** Typing is never blocked at the limit, so a comment can go over it; it just can't be sent. */
export function isCommentTooLong(content: string): boolean {
  return content.length > COMMENT_MAX_LENGTH
}

export type WorkItemCommentFormValues = z.input<typeof workItemCommentSchema>
