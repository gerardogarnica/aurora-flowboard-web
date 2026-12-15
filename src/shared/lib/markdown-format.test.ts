import { describe, expect, it } from 'vitest'
import {
  applyMarkdownFormat,
  applyTextEdit,
  continueList,
  type MarkdownFormat,
  type TextEdit,
  type TextSelection,
} from './markdown-format'

// Notation: «…» is the selection, ‸ a caret with nothing selected.
function parse(marked: string): TextSelection {
  const caret = marked.indexOf('‸')
  if (caret !== -1) return { value: marked.replace('‸', ''), selectionStart: caret, selectionEnd: caret }
  const start = marked.indexOf('«')
  const end = marked.indexOf('»') - 1
  return { value: marked.replace('«', '').replace('»', ''), selectionStart: start, selectionEnd: end }
}

function show(value: string, edit: TextEdit): string {
  const next = applyTextEdit(value, edit)
  if (edit.selectionStart === edit.selectionEnd) {
    return next.slice(0, edit.selectionStart) + '‸' + next.slice(edit.selectionStart)
  }
  return (
    next.slice(0, edit.selectionStart) +
    '«' +
    next.slice(edit.selectionStart, edit.selectionEnd) +
    '»' +
    next.slice(edit.selectionEnd)
  )
}

function format(markdownFormat: MarkdownFormat, marked: string): string {
  const selection = parse(marked)
  return show(selection.value, applyMarkdownFormat(markdownFormat, selection))
}

function enter(marked: string): string | null {
  const selection = parse(marked)
  const edit = continueList(selection)
  return edit && show(selection.value, edit)
}

describe('applyMarkdownFormat — inline', () => {
  it.each<[MarkdownFormat, string, string]>([
    ['bold', 'a «word» b', 'a **«word»** b'],
    ['italic', 'a «word» b', 'a *«word»* b'],
    ['strikethrough', 'a «word» b', 'a ~~«word»~~ b'],
    ['code', 'run «pnpm dev» now', 'run `«pnpm dev»` now'],
  ])('%s wraps the selection', (fmt, input, expected) => {
    expect(format(fmt, input)).toBe(expected)
  })

  it('inserts a selected placeholder when nothing is selected', () => {
    expect(format('bold', 'a ‸')).toBe('a **«bold text»**')
    expect(format('code', '‸')).toBe('`«code»`')
  })

  it('keeps the outer spaces of a double-clicked word outside the markers', () => {
    expect(format('bold', 'a «word »b')).toBe('a **«word»** b')
  })

  it('toggles off, with the markers outside or inside the selection', () => {
    expect(format('bold', 'a **«word»** b')).toBe('a «word» b')
    expect(format('bold', 'a «**word**» b')).toBe('a «word» b')
    expect(format('code', '`«x»`')).toBe('«x»')
  })

  it('tells bold and italic apart, though both use *', () => {
    expect(format('italic', '**«x»**')).toBe('***«x»***')
    expect(format('bold', '***«x»***')).toBe('*«x»*')
    expect(format('italic', '***«x»***')).toBe('**«x»**')
  })

  it('turns a multi-line selection into a fenced code block', () => {
    expect(format('code', 'intro\n«a = 1\nb = 2»\nend')).toBe('intro\n\n```\n«a = 1\nb = 2»\n```\n\nend')
    expect(format('code', 'x\n\n«```\na\n```»')).toBe('x\n\n«a»')
  })
})

describe('applyMarkdownFormat — links and tables', () => {
  it('makes selected words the label and selects the url to type over', () => {
    expect(format('link', 'see «the docs» here')).toBe('see [the docs](«url») here')
    expect(format('link', '‸')).toBe('[link text](«url»)')
  })

  it('makes a selected URL the target and selects the label', () => {
    expect(format('link', 'go «https://example.com»')).toBe('go [«link text»](https://example.com)')
  })

  it('inserts a table after the current line, as its own block', () => {
    expect(format('table', 'intro‸ text\nnext')).toBe(
      'intro text\n\n| «Column 1» | Column 2 |\n| --- | --- |\n| Cell | Cell |\n\nnext',
    )
    expect(format('table', '‸')).toBe('| «Column 1» | Column 2 |\n| --- | --- |\n| Cell | Cell |')
  })
})

describe('applyMarkdownFormat — line formats', () => {
  it('prefixes the current line and leaves the caret at its end', () => {
    expect(format('heading', 'Ti‸tle')).toBe('### Title‸')
    expect(format('bulletList', '‸')).toBe('- ‸')
  })

  it('prefixes every selected line, numbering a numbered list', () => {
    expect(format('numberedList', '«one\ntwo\nthree»')).toBe('«1. one\n2. two\n3. three»')
    expect(format('taskList', '«a\nb»')).toBe('«- [ ] a\n- [ ] b»')
  })

  it('uses the whole lines a partial selection touches', () => {
    expect(format('quote', 'al«pha\nbe»ta')).toBe('«> alpha\n> beta»')
  })

  it('toggles off when every line already has it', () => {
    expect(format('bulletList', '«- a\n- b»')).toBe('«a\nb»')
    expect(format('heading', '## T‸')).toBe('T‸')
  })

  it('switches one kind of list for another', () => {
    expect(format('numberedList', '«- a\n- [x] b»')).toBe('«1. a\n2. b»')
  })

  it('separates a list from paragraph lines around it, so they are not swallowed into it', () => {
    expect(format('bulletList', 'before\nit‸em\nafter')).toBe('before\n\n- item‸\n\nafter')
    expect(format('bulletList', '- a\nb‸')).toBe('- a\n- b‸')
  })
})

describe('continueList', () => {
  it.each([
    ['- one‸', '- one\n- ‸'],
    ['* one‸', '* one\n* ‸'],
    ['1. one‸', '1. one\n2. ‸'],
    ['9) nine‸', '9) nine\n10) ‸'],
    ['- [x] done‸', '- [x] done\n- [ ] ‸'],
    ['  - nested‸', '  - nested\n  - ‸'],
  ])('%j → %j', (input, expected) => {
    expect(enter(input)).toBe(expected)
  })

  it('ends the list on an empty item', () => {
    expect(enter('- a\n- ‸')).toBe('- a\n‸')
  })

  it('leaves Enter alone outside a list or inside the marker', () => {
    expect(enter('plain‸')).toBeNull()
    expect(enter('-‸ a')).toBeNull()
    expect(enter('- «a»')).toBeNull()
  })
})
