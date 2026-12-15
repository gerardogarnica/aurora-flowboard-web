import { Editor } from '@tiptap/core'
import { renderRichText } from './rich-text'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createEditorExtensions,
  getEditorMarkdown,
  looksLikeMarkdown,
  renderedLook,
  toLinkUrl,
  toVisualMarkdown,
  toggleCodeBlock,
} from './visual-editor'

let editor: Editor | undefined

function open(markdown = '') {
  editor = new Editor({
    element: document.body.appendChild(document.createElement('div')),
    extensions: createEditorExtensions(),
    content: markdown,
    contentType: 'markdown',
  })
  return editor
}

/** What saving stores after typing `text` as is, with no formatting. */
function typeLiterally(text: string) {
  const typed = open()
  typed.commands.insertContent({ type: 'text', text })
  return getEditorMarkdown(typed)
}

afterEach(() => {
  editor?.destroy()
  editor = undefined
  document.body.replaceChildren()
})

describe('toVisualMarkdown — texts the visual editor can open', () => {
  it.each([
    ['line breaks', 'line one\nline two\n\nnew paragraph'],
    ['extra blank lines', 'a\n\n\n\nb'],
    ['emphasis', '**bold** *em* ~~old~~ `code` ***both***'],
    ['headings', '# A\n\n## B\n\ntext'],
    ['heading next to a list', '## Steps\n1. one\n2. two'],
    ['nested lists', '- a\n- b\n  - c\n  - d\n- e'],
    ['mixed lists', '1. a\n2. b\n   - x\n3. c'],
    ['numbering from 3', '3. a\n4. b'],
    ['loose list', '- a\n\n- b'],
    ['paragraphs in an item', '1. a\n\n   more a\n\n2. b'],
    ['code in an item', '9. a\n10. run:\n\n    ```\n    x\n      y\n    ```'],
    ['tasks', '- [x] done\n- [ ] todo\n  - [x] nested'],
    ['quote', '> quote\n> second\n\nafter'],
    ['code block', '```ts\nconst a = 1\n\nif (a < 2) {}\n```'],
    ['code block with a fence', '````\n```\nx\n```\n````'],
    ['indented code', '    indented\n    code'],
    ['table', '| A | B |\n|---|--:|\n| a \\| b | **2** |\n| `x` |  |'],
    ['tables in a row', '| A |\n|---|\n| 1 |\n\n| B |\n|---|\n| 2 |\n\nend'],
    ['links', '[docs](https://example.com) https://example.com/x_y_z?a=1&b=2'],
    ['image', 'before ![alt](https://example.com/a.png) after'],
    ['rule', 'a\n\n---\n\nb'],
    ['literal symbols', '\\*no\\* 2 * 3 * 4 snake_case_name a < b && c > d R&D'],
    ['Windows path', 'C:\\SourcesGG\\aurora\\*.cs and {@Request}'],
    ['letters are no list', 'a) one\nb) two\nIV. four'],
  ])('%s: reads the same once saved, and saving it again changes nothing', (_name, markdown) => {
    const saved = toVisualMarkdown(markdown)
    expect(saved).not.toBeNull()
    expect(renderedLook(saved!)).toBe(renderedLook(markdown))
    expect(toVisualMarkdown(saved!)).toBe(saved)
  })

  it.each([
    ['keyboard keys', 'press <kbd>Ctrl</kbd>'],
    ['details', '<details><summary>More</summary>\n\nHidden\n\n</details>'],
    ['alignment', '<div align="center">centered</div>'],
    ['image size', '<img src="https://example.com/a.png" width="50">'],
  ])('%s: refuses a text it would change', (_name, markdown) => {
    expect(toVisualMarkdown(markdown)).toBeNull()
  })
})

describe('renderedLook', () => {
  it('tells apart what reads differently, code indentation included', () => {
    expect(renderedLook('a **b**')).not.toBe(renderedLook('a b'))
    expect(renderedLook('```\n x\n```')).not.toBe(renderedLook('```\n  x\n```'))
    expect(renderedLook('a\nb')).not.toBe(renderedLook('a b'))
  })

  it('ignores how the Markdown is written', () => {
    expect(renderedLook('* a\n* b')).toBe(renderedLook('- a\n\n- b'))
    expect(renderedLook('__x__  \ny')).toBe(renderedLook('**x**\ny'))
  })
})

describe('typed text', () => {
  it.each(['2 * 3 * 4', 'snake_case_name', 'List<string>', '<script>x</script>', '# not a heading', '- not a list', '1. no', '> no', '---', '`x`', '[a](b)', 'a | b', 'C:\\temp\\*.cs', '&amp;'])(
    '%s reads back exactly as typed',
    (text) => {
      const { body } = new DOMParser().parseFromString(renderRichText(typeLiterally(text)), 'text/html')
      expect(body.textContent?.trim()).toBe(text)
    },
  )

  it('drops the empty paragraphs around the text', () => {
    const typed = open()
    typed.commands.setContent('<p></p><p></p><p>a</p><p></p><p></p>')
    expect(getEditorMarkdown(typed)).toBe('a')
    typed.commands.setContent('<p></p><p></p>')
    expect(getEditorMarkdown(typed)).toBe('')
  })

  it('keeps a line break inside a table cell', () => {
    const typed = open()
    typed.commands.setContent(
      '<table><tr><th><p>A</p></th></tr><tr><td><p>x<br>y</p><p>z</p></td></tr></table>',
    )
    const saved = getEditorMarkdown(typed)
    expect(toVisualMarkdown(saved)).not.toBeNull()
    expect(renderedLook(saved)).toContain('x<br></br>y<br></br>z')
  })
})

it('leaves one blank line around a table', () => {
  const markdown = 'a\n\n| A   |\n| --- |\n| 1   |\n\nb'
  expect(toVisualMarkdown(markdown)).toBe(markdown)
})

describe('untrusted HTML', () => {
  it('never reaches the editor', () => {
    const win = window as unknown as Record<string, unknown>
    const { view } = open(
      '<img src="x" onerror="window.__xss = 1"><script>window.__xss = 2</script> [x](javascript:alert(1))\n\n<div style="position:fixed" class="inset-0">y</div>',
    )
    const html = view.dom.innerHTML
    expect(html).not.toMatch(/onerror|<script|javascript:|position:|inset-0/)
    expect(win.__xss).toBeUndefined()
  })
})

describe('looksLikeMarkdown', () => {
  it.each(['# Title', '- a\n- b', '1. a', '> q', '```\nx\n```', '| a | b |', 'some **bold**', 'run `pnpm`', '[a](https://x.com)'])(
    'yes: %j',
    (text) => expect(looksLikeMarkdown(text)).toBe(true),
  )
  it.each(['plain text', 'a - b', '2 * 3 * 4', '#hashtag', 'List<string>', 'a || b', 'line\nline'])('no: %j', (text) =>
    expect(looksLikeMarkdown(text)).toBe(false),
  )
})

describe('toLinkUrl', () => {
  it.each([
    ['example.com/a b', 'https://example.com/a%20b'],
    [' https://example.com ', 'https://example.com'],
    ['localhost:5173/x', 'https://localhost:5173/x'],
    ['ana@example.com', 'mailto:ana@example.com'],
    ['/projects/1', '/projects/1'],
    ['javascript:alert(1)', null],
    ['data:text/html,x', null],
    ['  ', null],
  ])('%j → %j', (input, expected) => expect(toLinkUrl(input)).toBe(expected))
})

describe('toggleCodeBlock', () => {
  it('makes one block of several paragraphs, and turns it back', () => {
    const typed = open('a = 1\nb = 2\n\nc = 3')
    typed.commands.selectAll()
    toggleCodeBlock(typed)
    expect(getEditorMarkdown(typed)).toBe('```\na = 1\nb = 2\nc = 3\n```')
    typed.commands.setTextSelection(2)
    toggleCodeBlock(typed)
    expect(getEditorMarkdown(typed)).not.toContain('```')
  })
})

describe('pasting text', () => {
  const paste = (text: string, plain = false) => {
    const target = open()
    const parse = target.view.someProp('clipboardTextParser')!
    const slice = parse(text, target.state.selection.$from, plain, target.view)
    target.view.dispatch(target.state.tr.replaceSelection(slice))
    return getEditorMarkdown(target)
  }

  it('formats Markdown', () => expect(paste('# Title\n\n- **a**\n- b')).toBe('# Title\n\n- **a**\n- b'))
  it('keeps it literal with Ctrl/⌘+Shift+V', () => expect(paste('**a**', true)).toBe('\\*\\*a\\*\\*'))
  it('keeps the lines of any other text', () => expect(paste('a\r\nb\r\n\r\nc')).toBe('a  \nb\n\nc'))
})

describe('typing Markdown', () => {
  /** Types a character at a time, through the input rules, as the browser would. */
  const type = (text: string) => {
    const target = open()
    const { view } = target
    for (const char of text) {
      const { from, to } = view.state.selection
      const isHandled = view.someProp('handleTextInput', (handle) => handle(view, from, to, char, () => view.state.tr))
      if (!isHandled) view.dispatch(view.state.tr.insertText(char, from, to))
    }
    return target.getJSON()
  }

  it('formats *x* and _x_', () => {
    for (const text of ['a *word*', 'a _word_']) {
      expect(JSON.stringify(type(text))).toContain('"marks":[{"type":"italic"}],"text":"word"')
    }
  })

  it('leaves a multiplication alone', () => {
    expect(JSON.stringify(type('2 * 3 * 4'))).toContain('"text":"2 * 3 * 4"')
  })
})
