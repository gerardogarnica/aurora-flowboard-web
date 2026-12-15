/**
 * The toolbar's edits in `MarkdownEditor`, as pure functions over the textarea's value and selection, so
 * people can format without knowing the syntax. Each returns the range of the original value to
 * replace, the text to put there, and the selection to leave in the new value. `MarkdownEditor`
 * applies the edit in a way that keeps the browser's undo history.
 */

export type MarkdownFormat =
  | 'heading'
  | 'bold'
  | 'italic'
  | 'strikethrough'
  | 'code'
  | 'codeBlock'
  | 'link'
  | 'quote'
  | 'bulletList'
  | 'numberedList'
  | 'taskList'
  | 'table'

export interface TextSelection {
  value: string
  selectionStart: number
  selectionEnd: number
}

export interface TextEdit {
  /** Range of the original value to replace. */
  start: number
  end: number
  text: string
  /** Selection in the new value. */
  selectionStart: number
  selectionEnd: number
}

export function applyMarkdownFormat(format: MarkdownFormat, selection: TextSelection): TextEdit {
  switch (format) {
    case 'bold':
      return toggleInline(selection, BOLD)
    case 'italic':
      return toggleInline(selection, ITALIC)
    case 'strikethrough':
      return toggleInline(selection, STRIKETHROUGH)
    case 'code':
      return selectedText(selection).includes('\n') ? toggleCodeBlock(selection) : toggleInline(selection, INLINE_CODE)
    case 'codeBlock':
      return toggleCodeBlock(selection)
    case 'link':
      return insertLink(selection)
    case 'table':
      return insertTable(selection)
    default:
      return toggleLinePrefix(selection, LINE_FORMATS[format])
  }
}

/** Applies an edit to a string — what the textarea ends up holding. */
export function applyTextEdit(value: string, edit: TextEdit): string {
  return value.slice(0, edit.start) + edit.text + value.slice(edit.end)
}

function selectedText({ value, selectionStart, selectionEnd }: TextSelection): string {
  return value.slice(selectionStart, selectionEnd)
}

// ─── Inline: bold, italic, strikethrough, code ─────────────────────────────────────────────────

interface InlineFormat {
  marker: string
  placeholder: string
  /** Whether a run of the marker's character this long already applies the format. */
  isApplied: (run: number) => boolean
}

// `*` (not `_`) for italic: `_` doesn't work inside a word. Bold and italic share the `*`
// character, so presence is read from the run length: `***x***` is both, `**x**` only bold.
const BOLD: InlineFormat = { marker: '**', placeholder: 'bold text', isApplied: (run) => run >= 2 }
const ITALIC: InlineFormat = { marker: '*', placeholder: 'italic text', isApplied: (run) => run % 2 === 1 }
const STRIKETHROUGH: InlineFormat = { marker: '~~', placeholder: 'strikethrough text', isApplied: (run) => run >= 2 }
const INLINE_CODE: InlineFormat = { marker: '`', placeholder: 'code', isApplied: (run) => run >= 1 }

function runLength(text: string, char: string, from: number, step: 1 | -1): number {
  let run = 0
  for (let i = from; i >= 0 && i < text.length && text[i] === char; i += step) run++
  return run
}

function toggleInline(selection: TextSelection, format: InlineFormat): TextEdit {
  const { value } = selection
  const { marker, placeholder, isApplied } = format
  const char = marker[0]
  const size = marker.length

  // Leave the selection's outer spaces outside the markers: double-clicking a word on Windows
  // selects its trailing space, and `**word **` isn't bold.
  let start = selection.selectionStart
  let end = selection.selectionEnd
  while (start < end && /\s/.test(value[start])) start++
  while (end > start && /\s/.test(value[end - 1])) end--

  // Already formatted, markers inside the selection: `[**x**]` → `x`.
  const inner = value.slice(start, end)
  if (
    inner.length > size * 2 &&
    isApplied(runLength(inner, char, 0, 1)) &&
    isApplied(runLength(inner, char, inner.length - 1, -1))
  ) {
    const text = inner.slice(size, -size)
    return { start, end, text, selectionStart: start, selectionEnd: start + text.length }
  }

  // Already formatted, markers just outside it: `**[x]**` → `x`.
  if (isApplied(runLength(value, char, start - 1, -1)) && isApplied(runLength(value, char, end, 1))) {
    const text = value.slice(start, end)
    return { start: start - size, end: end + size, text, selectionStart: start - size, selectionEnd: end - size }
  }

  // Nothing selected: insert a selected placeholder, so it's clear what to type over.
  const content = inner || placeholder
  return {
    start,
    end,
    text: marker + content + marker,
    selectionStart: start + size,
    selectionEnd: start + size + content.length,
  }
}

// ─── Links and tables ──────────────────────────────────────────────────────────────────────────

const URL_ONLY = /^https?:\/\/\S+$/i

function insertLink(selection: TextSelection): TextEdit {
  const { selectionStart: start, selectionEnd: end } = selection
  const selected = selectedText(selection).trim()

  // A selected URL becomes the target; select the text to type over.
  if (URL_ONLY.test(selected)) {
    const label = 'link text'
    return { start, end, text: `[${label}](${selected})`, selectionStart: start + 1, selectionEnd: start + 1 + label.length }
  }

  // Selected words become the label; select `url` to type over.
  const label = selected.replace(/\s+/g, ' ') || 'link text'
  const urlStart = start + label.length + 3
  return { start, end, text: `[${label}](url)`, selectionStart: urlStart, selectionEnd: urlStart + 3 }
}

const TABLE_TEMPLATE = '| Column 1 | Column 2 |\n| --- | --- |\n| Cell | Cell |'

function insertTable({ value, selectionEnd }: TextSelection): TextEdit {
  // After the line the caret is on, never splitting it; a table needs its own block.
  const at = lineEndAt(value, selectionEnd)
  const before = blankLinesBefore(value, at)
  const text = before + TABLE_TEMPLATE + blankLinesAfter(value, at)
  const headerStart = at + before.length + 2
  return { start: at, end: at, text, selectionStart: headerStart, selectionEnd: headerStart + 'Column 1'.length }
}

// ─── Line formats: heading, quote, lists, code block ───────────────────────────────────────────

interface LineFormat {
  /** The prefix for the line at `index` among the non-blank lines. */
  prefix: (index: number) => string
  /** Lines already in this format. */
  matches: RegExp
  /** Prefixes this format replaces when applied (e.g. a bullet turned into a numbered item). */
  replaces: RegExp
  /** Lines that belong to the same block, so no blank line is needed next to them. */
  sameBlock: RegExp | null
  /** Prefix blank lines too (a quote stays one quote across a blank line). */
  prefixBlankLines: boolean
}

const LIST_ITEM = /^\s*(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] )/

const LINE_FORMATS: Record<'heading' | 'quote' | 'bulletList' | 'numberedList' | 'taskList', LineFormat> = {
  heading: {
    prefix: () => '### ',
    matches: /^#{1,6} /,
    replaces: /^#{1,6} /,
    sameBlock: null,
    prefixBlankLines: false,
  },
  quote: {
    prefix: () => '> ',
    matches: /^> ?/,
    replaces: /^$/,
    sameBlock: /^>/,
    prefixBlankLines: true,
  },
  bulletList: {
    prefix: () => '- ',
    matches: /^\s*[-*+] (?!\[[ xX]\] )/,
    replaces: LIST_ITEM,
    sameBlock: LIST_ITEM,
    prefixBlankLines: false,
  },
  numberedList: {
    prefix: (index) => `${index + 1}. `,
    matches: /^\s*\d+[.)] /,
    replaces: LIST_ITEM,
    sameBlock: LIST_ITEM,
    prefixBlankLines: false,
  },
  taskList: {
    prefix: () => '- [ ] ',
    matches: /^\s*[-*+] \[[ xX]\] /,
    replaces: LIST_ITEM,
    sameBlock: LIST_ITEM,
    prefixBlankLines: false,
  },
}

function lineStartAt(value: string, index: number): number {
  return value.lastIndexOf('\n', index - 1) + 1
}

function lineEndAt(value: string, index: number): number {
  const end = value.indexOf('\n', index)
  return end === -1 ? value.length : end
}

/** The full lines the selection touches. A selection ending right after a newline stops before it. */
function selectedLines({ value, selectionStart, selectionEnd }: TextSelection) {
  const lastIndex = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd
  const start = lineStartAt(value, selectionStart)
  const end = lineEndAt(value, lastIndex)
  return { start, end, lines: value.slice(start, end).split('\n') }
}

/** The line before the one starting at `lineStart`, or null on the first line. */
function previousLine(value: string, lineStart: number): string | null {
  if (lineStart === 0) return null
  return value.slice(lineStartAt(value, lineStart - 1), lineStart - 1)
}

/** The line after the one ending at `lineEnd`, or null on the last line. */
function nextLine(value: string, lineEnd: number): string | null {
  if (lineEnd >= value.length) return null
  return value.slice(lineEnd + 1, lineEndAt(value, lineEnd + 1))
}

function needsSeparation(line: string | null, sameBlock: RegExp | null): boolean {
  return line !== null && line.trim() !== '' && !(sameBlock && sameBlock.test(line))
}

function toggleLinePrefix(selection: TextSelection, format: LineFormat): TextEdit {
  const { value, selectionStart, selectionEnd } = selection
  const { start, end, lines } = selectedLines(selection)
  const contentLines = lines.filter((line) => line.trim() !== '')

  // Every line already has it: take it off.
  if (contentLines.length > 0 && contentLines.every((line) => format.matches.test(line))) {
    const text = lines.map((line) => line.replace(format.matches, '')).join('\n')
    return selectionEdit(start, end, text, selectionStart === selectionEnd)
  }

  let index = 0
  const text = lines
    .map((line) => {
      if (line.trim() === '' && !(format.prefixBlankLines || lines.length === 1)) return line
      return format.prefix(index++) + line.replace(format.replaces, '')
    })
    .join('\n')

  // A list or quote right after a paragraph line would swallow the next line as a lazy
  // continuation (`- item\nnext` puts "next" in the item), so keep it a block of its own.
  const before = format.sameBlock && needsSeparation(previousLine(value, start), format.sameBlock) ? '\n' : ''
  const after = format.sameBlock && needsSeparation(nextLine(value, end), format.sameBlock) ? '\n' : ''
  const edit = selectionEdit(start + before.length, end + before.length, text, selectionStart === selectionEnd)
  return { ...edit, start, end, text: before + text + after }
}

/** Selects the rewritten lines, or puts the caret at the end of a single line that had no selection. */
function selectionEdit(start: number, end: number, text: string, caretOnly: boolean): TextEdit {
  const textEnd = start + text.length
  return { start, end, text, selectionStart: caretOnly && !text.includes('\n') ? textEnd : start, selectionEnd: textEnd }
}

const FENCE = '```'

function toggleCodeBlock(selection: TextSelection): TextEdit {
  const { value } = selection
  const { start, end, lines } = selectedLines(selection)

  if (lines.length >= 2 && lines[0].startsWith(FENCE) && lines[lines.length - 1].trim() === FENCE) {
    const text = lines.slice(1, -1).join('\n')
    return { start, end, text, selectionStart: start, selectionEnd: start + text.length }
  }

  const before = blankLinesBefore(value, start)
  const body = lines.join('\n')
  const text = `${before}${FENCE}\n${body}\n${FENCE}${blankLinesAfter(value, end)}`
  const bodyStart = start + before.length + FENCE.length + 1
  return { start, end, text, selectionStart: bodyStart, selectionEnd: bodyStart + body.length }
}

/** Newlines to put before a block inserted at `at` so a blank line separates it from the text above. */
function blankLinesBefore(value: string, at: number): string {
  const head = value.slice(0, at)
  if (head.trim() === '' || head.endsWith('\n\n')) return ''
  return head.endsWith('\n') ? '\n' : '\n\n'
}

/** Newlines to put after a block inserted at `at` so a blank line separates it from the text below. */
function blankLinesAfter(value: string, at: number): string {
  const tail = value.slice(at)
  if (tail.trim() === '' || tail.startsWith('\n\n')) return ''
  return tail.startsWith('\n') ? '\n' : '\n\n'
}

// ─── Enter inside a list ───────────────────────────────────────────────────────────────────────

const LIST_PREFIX = /^(\s*)(?:([-*+]) \[[ xX]\] |([-*+]) |(\d+)([.)]) )/

/**
 * Enter at the end of a list item starts the next one (`- `, `2. `, `- [ ] `); Enter on an item
 * with nothing after its marker ends the list. Null when Enter should just insert a newline.
 */
export function continueList({ value, selectionStart, selectionEnd }: TextSelection): TextEdit | null {
  if (selectionStart !== selectionEnd) return null
  const lineStart = lineStartAt(value, selectionStart)
  const line = value.slice(lineStart, lineEndAt(value, selectionStart))
  const match = LIST_PREFIX.exec(line)
  if (!match || selectionStart - lineStart < match[0].length) return null

  // An empty item: drop its marker and end the list.
  if (line.slice(match[0].length).trim() === '') {
    return { start: lineStart, end: lineStart + line.length, text: '', selectionStart: lineStart, selectionEnd: lineStart }
  }

  const [, indent, taskBullet, bullet, number, delimiter] = match
  const prefix = taskBullet
    ? `${indent}${taskBullet} [ ] `
    : bullet
      ? `${indent}${bullet} `
      : `${indent}${Number(number) + 1}${delimiter} `
  const text = `\n${prefix}`
  const caret = selectionStart + text.length
  return { start: selectionStart, end: selectionStart, text, selectionStart: caret, selectionEnd: caret }
}
