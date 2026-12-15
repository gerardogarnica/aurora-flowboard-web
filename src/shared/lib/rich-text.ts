import { Marked } from 'marked'
import DOMPurify from 'dompurify'

/**
 * Rich text (work-item descriptions and comments) is "GitHub Flavored Markdown + untrusted HTML".
 * The API stores and returns it verbatim — it neither renders nor sanitizes it (ADR 0002 in
 * aurora-flowboard-api, `docs/architecture/adr/0002-rich-text-stored-raw.md`). Rendering and
 * sanitizing are this file's job, and every reader and preview goes through `renderRichText` so
 * the preview shows exactly what everyone else will see.
 */

// `breaks`: a single newline is a <br>, like GitHub comments. Text written before Markdown was
// supported keeps its line breaks that way.
const marked = new Marked({ gfm: true, breaks: true, async: false })

// A private instance: the hooks below must not leak into any other DOMPurify user.
const purify = DOMPurify(window)

// ADR 0002's minimum (script, iframe, style, object, embed), plus whatever would let a comment
// post a form, impersonate a control, or retarget the page. `USE_PROFILES.html` already drops
// SVG and MathML.
const FORBID_TAGS = [
  'script',
  'iframe',
  'frame',
  'frameset',
  'style',
  'object',
  'embed',
  'base',
  'link',
  'meta',
  'form',
  'button',
  'textarea',
  'select',
  'option',
]

// Styles and classes would let content restyle itself with the app's own Tailwind classes
// (e.g. `fixed inset-0`) and cover the UI; ids could collide with the page's aria-* wiring.
const FORBID_ATTR = ['style', 'class', 'id', 'name']

const URI_ATTRIBUTES = new Set(['href', 'src', 'srcset', 'poster', 'action', 'formaction', 'cite', 'background', 'xlink:href'])
const DATA_URI = /^\s*data:/i

// `data:` URIs only on images. DOMPurify also allows them on audio/video/source/track by default.
purify.addHook('uponSanitizeAttribute', (node, data) => {
  if (node.nodeName !== 'IMG' && URI_ATTRIBUTES.has(data.attrName) && DATA_URI.test(data.attrValue)) {
    data.keepAttr = false
  }
})

purify.addHook('afterSanitizeAttributes', (node) => {
  if (node.nodeName === 'A' && node.hasAttribute('href')) {
    // Never navigate the app away, and don't hand it `window.opener` or the referrer.
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer nofollow')
  } else if (node.nodeName === 'IMG') {
    node.setAttribute('referrerpolicy', 'no-referrer')
    node.setAttribute('loading', 'lazy')
  } else if (node.nodeName === 'INPUT') {
    // GFM task lists render `<input type="checkbox" disabled>`; any other input is pinned to that.
    node.setAttribute('type', 'checkbox')
    node.setAttribute('disabled', '')
  }
})

/** Markdown → sanitized HTML, safe for `dangerouslySetInnerHTML`. */
export function renderRichText(text: string): string {
  const html = marked.parse(text, { async: false })
  return purify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS, FORBID_ATTR })
}

// .NET's `char.IsWhiteSpace`, which the API uses. JS's `\s` and `trim()` differ in two code
// points: they count U+FEFF (BOM) as whitespace and .NET doesn't; .NET counts U+0085 (NEL).
const DOTNET_WHITESPACE = /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/

/**
 * The API's `RichText.Normalize`, step for step (aurora-flowboard-api,
 * `src/Aurora.Flowboard.Domain/Shared/RichText.cs`): drops the leading blank lines — everything
 * up to the last `\n` before the first non-whitespace character — and the trailing whitespace,
 * nothing else. The first line keeps its indentation (in Markdown it may be a code block), so
 * never `trim()` rich text.
 */
export function normalizeRichText(text: string): string {
  let contentStart = 0
  let index = 0
  while (index < text.length && DOTNET_WHITESPACE.test(text[index])) {
    if (text[index] === '\n') contentStart = index + 1
    index++
  }
  if (index === text.length) return ''

  let end = text.length
  while (end > contentStart && DOTNET_WHITESPACE.test(text[end - 1])) end--
  return text.slice(contentStart, end)
}

/** Whether the text has anything besides whitespace, by the API's definition. */
export function hasRichTextContent(text: string): boolean {
  return normalizeRichText(text) !== ''
}
