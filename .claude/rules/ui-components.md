---
paths:
  - "src/shared/components/**"
  - "src/components/ui/**"
---

# Shared and `ui/` components: how they work

`CLAUDE.md` says *which* primitive to use; this file covers their internals and the quirks to preserve.

## `InlineEditText`

- **Read mode:** a real `<button>` (Tab + Enter/Space), or plain text when `!canEdit`.
- **Single-line only** (titles, names). Multi-line rich text goes through `RichTextEditor`.
- **Commit and cancel:** Enter and blur commit. Escape cancels and calls `stopPropagation`, so it doesn't close a surrounding Dialog.
- **`onCommit`:** pass `(v) => mutation.mutateAsync(v)`. A rejected promise reopens the editor with what the user typed.
- **`maxLength`:** a hard input limit.
- **Focus:** returns to the button from its **ref callback**, during React's commit. A later `requestAnimationFrame` loses to Base UI's Dialog focus manager, which grabs focus in a microtask.
- **Edit hint:** the "Edit …" hint is a `hidden` element wired through `aria-describedby`. Visible text inside a `DialogTitle` would leak into the dialog's accessible name.

## `RichTextEditor` / `RichTextContent`

- **`RichTextContent`** renders through `renderRichText` (marked + DOMPurify) into `.rich-text`, whose typography lives in `index.css` (`@layer components`, sized in `em` to follow the container's `text-sm`).
- **`RichTextEditor`** looks like the saved text while you type and has a formatting toolbar, so nobody needs to know Markdown. `value` / `onChange` carry Markdown: use it through `<Controller>`, never `register`.
  - `value` is read **on mount only**. To load another text (clear it after posting), remount it with a `key`.
  - `onKeyDown` sits on the wrapper, so Escape and Ctrl/⌘+Enter also work from the toolbar. `className` sets the text area's height.
  - It isn't a form control: label it with `aria-label` or `aria-labelledby`, not `htmlFor`, and it has no `maxLength`. Forms show a counter and refuse to submit over the limit.
- **Two editors behind it:**
  - **`VisualEditor`** (Tiptap): a lazy chunk of ~165 KB gzip. Only it may import `shared/lib/visual-editor.ts` or `@tiptap/*`, and only `visual-editor-loader.ts` imports it. The loader fetches it once per page load; once it's here, every editor renders without the loading frame.
  - **`loadOnFocus`:** for an editor that's on screen whether or not anyone writes (the comment composer, open on every work item). It starts as a plain `Textarea` and brings the editor in on focus, carrying over what was typed meanwhile and the caret. Forms that open only to write (create, Edit) don't use it.
  - **Preload:** `ProjectBoardPage` calls `preloadVisualEditor()` when the user can write, so the chunk arrives while the board sits idle (`requestIdleCallback`, `setTimeout` on Safari). It's skipped with Save-Data or on 2G.
  - **`MarkdownEditor`** (textarea, Write / Preview): the fallback for a text the visual editor would change on save (`toVisualMarkdown` returns null: `<kbd>`, `<details>`, sized images…), or when the chunk fails to load. The check compares both texts as `renderRichText` shows them.
- **`visual-editor.ts`** holds the Tiptap extensions and the Markdown conversion. Its overrides each fix a case where saving changed the text; `visual-editor.test.ts` covers them, so keep it green when bumping Tiptap. In Tiptap's `extend`, a field set to `undefined` falls back to the parent's; `null` turns it off.
  - An unedited (or fully undone) text reports its original `value`, not the rewritten Markdown, so nothing is saved.
  - Pasted text that looks like Markdown is formatted; Ctrl/⌘+Shift+V pastes it literally.
  - `handleKeyDown` claims Ctrl/⌘+Enter (Tiptap would break the line) and Ctrl/⌘+K (link).
  - Moving focus back into the editor from a field that unmounts needs `editor.view.focus()` **before** the unmount. `commands.focus()` waits a frame and loses to Base UI's Dialog.
- **`RichTextToolbar`**, shared by both, is one Tab stop (roving tabindex, arrows / Home / End). Its buttons `preventDefault` on mousedown, so a click keeps the selection.
- **`MarkdownEditor`'s edits** are pure functions in `shared/lib/markdown-format.ts`, applied through `document.execCommand('insertText')` so Ctrl/⌘+Z undoes them. Never assign `textarea.value`.

## `DatePicker`

- **Value:** controlled and string-based. `value` / `onChange` carry `YYYY-MM-DD` (`''` when empty), the API's shape, so callers never touch `Date`.
- **`minDate`:** disables earlier days (`startOfToday()` for fields that can't be in the past).
- **Range:** from 5 years back to 10 years ahead, widened when the value or `minDate` falls outside. `startMonth` / `endMonth` are always set: without them, react-day-picker's dropdown caption goes from 100 years ago to December of the current year.
- **Clearing:** `clearable` (default `true`) adds a Clear button. The calendar is `required`, so re-clicking the selected day doesn't clear it.
- **`id`:** lands on the trigger, so `<Label htmlFor>` works.
- **Conversions:** `parseDateOnly`, `toDateOnly` (never `toISOString()`, which shifts to UTC) and `startOfToday()` in `shared/lib/date-format.ts`. `formatDate` splits date-only strings by hand, because `new Date('2026-08-31')` is UTC midnight and shows the previous day in negative-offset timezones.

## `ConfirmDialog`, `UnderlineTabs`, `PageHeader`

- **`ConfirmDialog`:** forced Cancel/Confirm with no close X; `variant="destructive"` for removals. `isPending` + `pendingLabel` only for confirms that wait for the server: they disable both buttons and block dismissal.
- **`UnderlineTabs`:** uses Base UI Tabs' *manual* activation (arrows move focus, Enter/Space selects), so lazily-fetched tabs load only when chosen.
  - Inactive panels unmount unless `keepMounted`; `ProjectDetailsModal` keeps them to preserve an unsaved draft.
  - Its class recipe lives in `underline-tab-classes.ts`, shared with `RouteTabs`. It's a separate `.ts` because react-refresh forbids non-component exports from a `.tsx`. The same reason puts `buttonVariants` in `ui/button-variants.ts`.
- **`PageHeader`:** renders `subtitle` in a `<div>`, because the board passes it a `<div>`-based avatar stack.

## `ui/` quirks

- **Select:** `SelectContent` defaults `alignItemWithTrigger` to **`false`**, deliberately unlike shadcn. With `true` the popup jumps so the selected item sits on the trigger. Don't set it back.
  - When an item's `value` differs from its label (an id), `SelectValue` needs a render function mapping value → label (see `AssigneeSelect`). That function also overrides `placeholder`, so it must return the placeholder itself.
- **Tooltip:** a disabled trigger needs a wrapping `<span>` as the trigger, since `disabled` sets `pointer-events-none`. `Sidebar`'s `CollapsedLabel` adds the tooltip only while the rail is collapsed.
- **Popover:** floating panels use the `ui/popover.tsx` Popover. A hand-rolled `createPortal` + `getBoundingClientRect` + `mousedown` panel froze while its container scrolled and never closed on Escape.
- **Calendar:** `ui/calendar.tsx` wraps `react-day-picker` v10. `date-fns` is only its transitive dependency, so never import it for display.
