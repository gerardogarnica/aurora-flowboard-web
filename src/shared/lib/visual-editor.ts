import { Editor, Extension, markInputRule, type JSONContent, type MarkdownParseHelpers, type MarkdownToken } from '@tiptap/core'
import { CodeBlock } from '@tiptap/extension-code-block'
import { Image } from '@tiptap/extension-image'
import { Italic } from '@tiptap/extension-italic'
import { Link } from '@tiptap/extension-link'
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableKit } from '@tiptap/extension-table'
import { Placeholder, Selection } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { Slice, type Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { StarterKit } from '@tiptap/starter-kit'
import { normalizeRichText, renderRichText } from './rich-text'

/**
 * The visual editor's document model: Tiptap extensions plus the conversion from and to the
 * Markdown the API stores. Heavy (Tiptap + ProseMirror), so only `VisualEditor`, a lazy chunk, may
 * import it.
 */

// ─── Extensions ────────────────────────────────────────────────────────────────────────────────

// marked's own numbered lists. Tiptap's tokenizer mis-indents code inside items, so each save would
// shift it, and reads "a)" and "IV." as lists, which the reader doesn't. `null` and not `undefined`:
// the latter falls back to the parent's.
const NumberedList = OrderedList.extend({
  markdownTokenizer: null as unknown as undefined,
  parseMarkdown: (token: MarkdownToken, helpers: MarkdownParseHelpers) => {
    if (token.type !== 'list' || !token.ordered) return []
    return {
      type: 'orderedList',
      ...(token.start && token.start > 1 ? { attrs: { start: token.start } } : {}),
      content: token.items ? helpers.parseChildren(token.items) : [],
    }
  },
})

// A fence longer than any run of backticks in the code, so code that contains ``` survives.
const FencedCodeBlock = CodeBlock.extend({
  renderMarkdown(node) {
    const text = (node.content ?? []).map((child) => child.text ?? '').join('')
    const longestRun = Math.max(0, ...[...text.matchAll(/`+/g)].map((match) => match[0].length))
    const fence = '`'.repeat(Math.max(3, longestRun + 1))
    return `${fence}${node.attrs?.language ?? ''}\n${text}\n${fence}`
  },
})

/** Escapes what would turn a line of plain text into a list, a heading or a rule. */
function escapeBlockSyntax(line: string): string {
  return line
    .replace(/^[ \t]+/, '')
    .replace(/^([-+*]|#{1,6})(?=\s|$)/, '\\$1')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')
    .replace(/^([-=_])(?=[-=_\s]*$)/, '\\$1')
}

const EscapedParagraph = Paragraph.extend({
  renderMarkdown(node, helpers, context) {
    const markdown = Paragraph.config.renderMarkdown?.call(this as never, node, helpers, context) ?? ''
    if (markdown === '&nbsp;' || context.parentType === 'tableCell') return markdown
    return markdown.split('\n').map(escapeBlockSyntax).join('\n')
  },
})

// Typing *x* or _x_ is italic, as in Markdown, only with the symbols against the text: Tiptap's own
// rule also takes the asterisks of "2 * 3 * 4".
const StrictItalic = Italic.extend({
  addInputRules() {
    return [/(?:^|\s)(\*(?![\s*])([^*]*[^\s*])\*)$/, /(?:^|\s)(_(?![\s_])([^_]*[^\s_])_)$/].map((find) =>
      markInputRule({ find, type: this.type }),
    )
  },
})

// Not inclusive: typing right after a link isn't part of it.
const ExclusiveLink = Link.extend({ inclusive: false })

// Without the blank lines Tiptap puts around a table, which pile up in the saved text.
const TrimmedTable = Table.extend({
  renderMarkdown(node, helpers, context) {
    return (Table.config.renderMarkdown?.call(this as never, node, helpers, context) ?? '').trim()
  },
})

// A Markdown cell is a single line: no lists, headings or code blocks in it.
const TextTableCell = TableCell.extend({ content: 'paragraph+' })
const TextTableHeader = TableHeader.extend({ content: 'paragraph+' })

// ─── Pasting ───────────────────────────────────────────────────────────────────────────────────

const MARKDOWN_SYNTAX = [
  /^ {0,3}(?:#{1,6}|[-*+]|\d{1,9}[.)]|>) \S/m, // heading, list, quote
  /^ {0,3}```/m,
  /^\|.+\|[ \t]*$/m,
  /\*\*[^\s*][^*\n]*\*\*/,
  /`[^`\n]+`/,
  /\[[^\]\n]+\]\([^)\s]+\)/,
]

/** Whether pasted plain text was probably written as Markdown. */
export function looksLikeMarkdown(text: string): boolean {
  return MARKDOWN_SYNTAX.some((syntax) => syntax.test(text))
}

/** Plain text as it looks: a blank line starts a paragraph, a newline is a line break. */
function plainTextContent(text: string): JSONContent[] {
  return text.split(/\n[ \t]*\n\s*/).map((block) => ({
    type: 'paragraph',
    content: block
      .split('\n')
      .flatMap((line, index): JSONContent[] => [
        ...(index > 0 ? [{ type: 'hardBreak' }] : []),
        ...(line ? [{ type: 'text', text: line }] : []),
      ]),
  }))
}

/**
 * Pasting text: Markdown is formatted (people who know it keep writing it elsewhere and pasting it
 * here), and any other text keeps its lines. Ctrl/⌘+Shift+V never formats. Text copied with its
 * HTML — from a web page, a document — doesn't come through here.
 */
const PasteText = Extension.create({
  name: 'pasteText',
  // Ahead of CodeBlock's own paste rule, below.
  priority: 1000,
  addProseMirrorPlugins() {
    const { editor } = this
    return [
      new Plugin({
        props: {
          clipboardTextParser(text, _context, plain) {
            const source = text.replace(/\r\n?/g, '\n')
            const json =
              !plain && editor.markdown && looksLikeMarkdown(source)
                ? editor.markdown.parse(source)
                : { type: 'doc', content: plainTextContent(source) }
            return Slice.maxOpen(editor.schema.nodeFromJSON(json).content)
          },
          // CodeBlock turns anything copied in VS Code into a code block. Right for a piece of
          // code; wrong for a single name or line, prose, or a Markdown file.
          handlePaste(view, event) {
            const vscode = event.clipboardData?.getData('vscode-editor-data')
            if (!vscode || editor.isActive('codeBlock')) return false
            const text = event.clipboardData?.getData('text/plain') ?? ''
            const mode = languageOf(vscode)
            if (mode === 'markdown') return editor.commands.insertContent(text, { contentType: 'markdown' })
            if (text.trim().includes('\n') && mode !== 'plaintext') return false
            return view.pasteText(text)
          },
        },
      }),
    ]
  },
})

function languageOf(vscodeData: string): string | undefined {
  try {
    return (JSON.parse(vscodeData) as { mode?: string }).mode
  } catch {
    return undefined
  }
}

// ─── The set ───────────────────────────────────────────────────────────────────────────────────

/** The extensions whose rules format pasted text. Not the Markdown ones: that's `PasteText`'s job. */
export const PASTE_RULES = ['link']

export function createEditorExtensions(placeholder = '') {
  return [
    // No underline: Markdown has none.
    StarterKit.configure({ underline: false, orderedList: false, codeBlock: false, paragraph: false, italic: false, link: false }),
    EscapedParagraph,
    StrictItalic,
    FencedCodeBlock,
    NumberedList,
    ExclusiveLink.configure({
      openOnClick: false,
      defaultProtocol: 'https',
      // Only real URLs: "README.md" and "asp.net" are also valid domains.
      shouldAutoLink: (url) => /^https?:\/\//i.test(url),
    }),
    Image.configure({
      inline: true,
      allowBase64: true,
      HTMLAttributes: { referrerpolicy: 'no-referrer', loading: 'lazy' },
    }),
    TableKit.configure({ table: false, tableCell: false, tableHeader: false }),
    TrimmedTable,
    TextTableCell,
    TextTableHeader,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder }),
    // Keeps the selection visible while the link field has focus.
    Selection.configure({ className: 'rich-text-selection' }),
    PasteText,
    // The same options as `renderRichText`, so both read a text the same way.
    Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  ]
}

// ─── Markdown ──────────────────────────────────────────────────────────────────────────────────

function isEmptyParagraph(node: JSONContent): boolean {
  return node.type === 'paragraph' && !node.content?.length
}

/** The editor's content as the Markdown to store, without the empty paragraphs around it. */
export function getEditorMarkdown(editor: Editor): string {
  const json = editor.getJSON()
  const blocks = json.content ?? []
  const start = blocks.findIndex((node) => !isEmptyParagraph(node))
  if (start === -1) return ''
  const end = blocks.findLastIndex((node) => !isEmptyParagraph(node))
  return normalizeRichText(editor.markdown?.serialize({ ...json, content: blocks.slice(start, end + 1) }) ?? '')
}

/**
 * The Markdown the visual editor would save for `text` without any edit, or null when saving it
 * would change how it reads: the editor has no notion of, say, `<kbd>` or `<details>` and drops them.
 * Such a text must be edited as Markdown instead.
 */
export function toVisualMarkdown(text: string): string | null {
  if (normalizeRichText(text) === '') return ''
  try {
    const editor = new Editor({
      element: null,
      extensions: createEditorExtensions(),
      content: text,
      contentType: 'markdown',
    })
    const markdown = getEditorMarkdown(editor)
    editor.destroy()
    return renderedLook(markdown) === renderedLook(text) ? markdown : null
  } catch {
    return null
  }
}

const COLLAPSIBLE_SPACE = /[ \t\n\r\f]+/g
const BLOCK_TAGS = 'p|div|br|hr|ul|ol|li|blockquote|pre|h[1-6]|table|thead|tbody|tr|th|td'
const SPACE_AROUND_BLOCKS = new RegExp(` *(</?(?:${BLOCK_TAGS})(?: [^>]*)?>) *`, 'g')

/** A text's rendered HTML, reduced to what can be seen: two texts with the same look read the same. */
export function renderedLook(text: string): string {
  const { body } = new DOMParser().parseFromString(renderRichText(text), 'text/html')
  return lookOfChildren(body).replace(SPACE_AROUND_BLOCKS, '$1')
}

function lookOfChildren(parent: Element): string {
  return [...parent.childNodes].map(lookOf).join('')
}

function lookOf(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    // Escaped, so no text can pass for a tag. A code block's spaces all show, so they're kept out
    // of the trimming around tags.
    const isCode = node.parentElement?.closest('pre')
    const shown = isCode ? JSON.stringify(text.trimEnd()).replaceAll(' ', '\\s') : text.replace(COLLAPSIBLE_SPACE, ' ')
    return shown.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  }
  if (!(node.nodeType === Node.ELEMENT_NODE)) return ''
  const element = node as Element
  const children = lookOfChildren(element)
  const tag = element.localName
  // A list reads the same whether or not its items are paragraphs.
  if (tag === 'p' && element.parentElement?.localName === 'li') return children
  const attributes = element
    .getAttributeNames()
    .sort()
    .map((name) => ` ${name}=${JSON.stringify(element.getAttribute(name)).replaceAll('>', '&gt;')}`)
    .join('')
  return `<${tag}${attributes}>${children}</${tag}>`
}

// ─── Links and code blocks ─────────────────────────────────────────────────────────────────────

/** What was typed in the link field as a URL: `example.com` → `https://example.com`. Null if unsafe. */
export function toLinkUrl(input: string): string | null {
  const url = input.trim().replace(/\s/g, '%20')
  if (!url) return null
  if (/^(?:https?|mailto|tel):/i.test(url) || /^[/#]/.test(url)) return url
  // Any other scheme (`javascript:`…), but not a host with a port (`localhost:5173`).
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(url)) return null
  return /^[^/]+@[^/]+$/.test(url) ? `mailto:${url}` : `https://${url}`
}

function blockText(node: ProseMirrorNode, from: number, to: number): string {
  return node.textBetween(from, to, '\n', (leaf) => (leaf.type.name === 'hardBreak' ? '\n' : ''))
}

/** Turns every selected paragraph into one code block; Tiptap's own command makes one of each. */
export function toggleCodeBlock(editor: Editor) {
  const { $from, $to } = editor.state.selection
  const range = $from.blockRange($to)
  const { codeBlock } = editor.schema.nodes
  if (
    editor.isActive('codeBlock') ||
    !range ||
    // Within one paragraph. Not after Ctrl/⌘+A, where both ends sit in the document itself.
    ($from.sameParent($to) && $from.parent.isTextblock) ||
    !range.parent.canReplaceWith(range.startIndex, range.endIndex, codeBlock)
  ) {
    editor.chain().focus().toggleCodeBlock().run()
    return
  }
  const text = blockText(editor.state.doc, range.start, range.end)
  editor
    .chain()
    .focus()
    .insertContentAt(
      { from: range.start, to: range.end },
      { type: 'codeBlock', ...(text ? { content: [{ type: 'text', text }] } : {}) },
    )
    .run()
}
