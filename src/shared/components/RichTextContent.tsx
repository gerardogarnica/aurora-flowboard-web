import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { renderRichText } from '@/shared/lib/rich-text'

/**
 * Shows rich text (Markdown + HTML) rendered and sanitized by `renderRichText`. Both reading a
 * description or comment and previewing one go through here, so they can't drift apart.
 * Typography lives in the `.rich-text` rules of `index.css`.
 */
export function RichTextContent({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => renderRichText(text), [text])

  // Safe: renderRichText sanitizes with DOMPurify's allow-list before anything reaches the DOM.
  return <div className={cn('rich-text', className)} dangerouslySetInnerHTML={{ __html: html }} />
}
