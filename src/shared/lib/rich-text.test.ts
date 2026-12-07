import { describe, expect, it } from 'vitest'
import { hasRichTextContent, normalizeRichText, renderRichText } from './rich-text'

/** Parses the rendered HTML the way the browser will when it's inserted. */
function render(text: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = renderRichText(text)
  return host
}

describe('renderRichText — GitHub Flavored Markdown', () => {
  it('renders headings, emphasis, lists and fenced code', () => {
    const host = render('# Title\n\n**bold** and *em*\n\n- one\n- two\n\n1. first\n\n```\nconst a = 1\n```')

    expect(host.querySelector('h1')?.textContent).toBe('Title')
    expect(host.querySelector('strong')?.textContent).toBe('bold')
    expect(host.querySelector('em')?.textContent).toBe('em')
    expect(host.querySelectorAll('ul > li')).toHaveLength(2)
    expect(host.querySelector('ol > li')?.textContent).toBe('first')
    expect(host.querySelector('pre > code')?.textContent).toBe('const a = 1\n')
  })

  it('renders tables, task lists, strikethrough and autolinks', () => {
    const host = render('| A | B |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~old~~ https://example.com')

    expect(host.querySelectorAll('table td')).toHaveLength(2)
    const boxes = host.querySelectorAll<HTMLInputElement>('li input[type="checkbox"]')
    expect(boxes).toHaveLength(2)
    expect(boxes[0].checked).toBe(true)
    expect(boxes[0].disabled).toBe(true)
    expect(host.querySelector('del')?.textContent).toBe('old')
    expect(host.querySelector('a')?.getAttribute('href')).toBe('https://example.com')
  })

  it('keeps single line breaks of plain text written before Markdown support', () => {
    const host = render('line one\nline two\n\nnew paragraph')

    const paragraphs = host.querySelectorAll('p')
    expect(paragraphs).toHaveLength(2)
    expect(paragraphs[0].innerHTML).toBe('line one<br>line two')
  })

  it('keeps a first-line indent as a code block', () => {
    expect(render('    indented code').querySelector('pre > code')?.textContent).toBe('indented code\n')
  })

  it('renders harmless embedded HTML as formatting', () => {
    const host = render('<b>bold</b> <kbd>Ctrl</kbd>\n\n<details><summary>More</summary>Hidden</details>')

    expect(host.querySelector('b')?.textContent).toBe('bold')
    expect(host.querySelector('kbd')?.textContent).toBe('Ctrl')
    expect(host.querySelector('details > summary')?.textContent).toBe('More')
  })
})

// The ADR 0002 contract (aurora-flowboard-api, docs/architecture/adr/0002-rich-text-stored-raw.md):
// no script/iframe/style/object/embed, no on* attributes, no javascript: URLs, and data: URLs
// only on images.
describe('renderRichText — sanitizing', () => {
  it.each([
    ['script', '<script>window.__xss = 1</script>'],
    ['iframe', '<iframe src="https://evil.test"></iframe>'],
    ['style', '<style>body { display: none }</style>'],
    ['object', '<object data="https://evil.test/x.swf"></object>'],
    ['embed', '<embed src="https://evil.test/x.swf">'],
    ['form', '<form action="https://evil.test"><input name="password"></form>'],
    ['button', '<button>Click</button>'],
    ['svg', '<svg><script>alert(1)</script></svg>'],
  ])('drops <%s>', (tag, html) => {
    expect(render(`text\n\n${html}`).querySelector(tag)).toBeNull()
  })

  it('drops event handler attributes', () => {
    const host = render('<img src="x.png" onerror="window.__xss = 1"> <a href="https://a.test" onclick="x()">a</a> <div onmouseover="x()">d</div>')

    const withHandlers = [...host.querySelectorAll('*')].filter((el) =>
      [...el.attributes].some((attr) => attr.name.startsWith('on')),
    )
    expect(withHandlers).toEqual([])
  })

  it('drops javascript: URLs, in Markdown links and in HTML', () => {
    const host = render('[md](javascript:alert(1)) <a href="javascript:alert(1)">html</a> <a href=" JaVaScRiPt:alert(1)">mixed</a>')

    for (const link of host.querySelectorAll('a')) {
      expect(link.getAttribute('href') ?? '').not.toMatch(/javascript:/i)
    }
  })

  it('allows data: URLs on images only', () => {
    const host = render(
      '<img src="data:image/png;base64,AAAA"> <a href="data:text/html,<script>alert(1)</script>">link</a> <video src="data:video/mp4;base64,AAAA"></video>',
    )

    expect(host.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
    expect(host.querySelector('a')?.hasAttribute('href')).toBe(false)
    expect(host.querySelector('video')?.hasAttribute('src')).toBe(false)
  })

  it('drops style, class and id attributes', () => {
    const el = render('<p style="position:fixed" class="fixed inset-0" id="root">x</p>').querySelector('p')

    expect(el?.hasAttribute('style')).toBe(false)
    expect(el?.hasAttribute('class')).toBe(false)
    expect(el?.hasAttribute('id')).toBe(false)
  })

  it('opens links in a new tab without opener or referrer', () => {
    const link = render('[site](https://example.com)').querySelector('a')

    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer nofollow')
  })

  it('pins any input to a disabled checkbox', () => {
    const input = render('<input type="text" value="x">').querySelector('input')

    expect(input?.getAttribute('type')).toBe('checkbox')
    expect(input?.disabled).toBe(true)
  })
})

// Mirrors the API's RichText.Normalize (aurora-flowboard-api, src/Aurora.Flowboard.Domain/Shared/RichText.cs).
describe('normalizeRichText', () => {
  it.each([
    ['\n\n    code\n# T  \n\n', '    code\n# T'],
    ['  abc  ', '  abc'],
    ['\r\n \t\r\nfirst\r\nsecond\r\n', 'first\r\nsecond'],
    ['a\n\n\nb', 'a\n\n\nb'],
    [' \n\t \n ', ''],
    ['', ''],
    // A lone \r counts as blank up to the last \n, as in .NET.
    ['\r\r\n  x', '  x'],
    // U+FEFF is content for .NET (char.IsWhiteSpace is false), though JS's trim() strips it.
    ['\uFEFFx\uFEFF', '\uFEFFx\uFEFF'],
    // U+0085 (NEL) is whitespace for .NET, though not for JS's trim().
    ['x\u0085', 'x'],
  ])('%j → %j', (input, expected) => {
    expect(normalizeRichText(input)).toBe(expected)
  })
})

describe('hasRichTextContent', () => {
  it('is false only for blank text', () => {
    expect(hasRichTextContent(' \n\t')).toBe(false)
    expect(hasRichTextContent('  x')).toBe(true)
    expect(hasRichTextContent('\uFEFF')).toBe(true)
  })
})
