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
- **`RichTextEditor`** takes every `Textarea` prop (`register(...)` spreads straight in, ref included) plus `previewSource`, the text to preview (`useWatch`).
  - The Write panel is `keepMounted`: the textarea's value, caret and undo history survive a trip to Preview.
  - `onKeyDown` sits on the wrapper, so it also hears keys while a tab has focus. `className` styles the textarea; `wrapperClassName` the wrapper.
  - The preview opens at the textarea's height, so the layout doesn't jump.
  - It keeps its own tab; to reset it to Write (after posting), remount it with a `key`.
- **Formatting toolbar** (`MarkdownToolbar`, in the tab row through `UnderlineTabs`' `listAside`, hidden in Preview): heading, bold, italic, strikethrough, quote, code, link, lists, task list, table, so nobody needs to know the syntax.
  - The edits are pure functions in `shared/lib/markdown-format.ts` (`applyMarkdownFormat`, `continueList`), tested on their own. They toggle (Bold on bold text unbolds), insert a selected placeholder when nothing is selected, and keep blocks (lists, quotes, tables, code fences) separated from paragraph lines so Markdown doesn't swallow the next line into them.
  - Edits go in through `document.execCommand('insertText')`, so Ctrl/⌘+Z undoes them and the `input` event reaches react-hook-form's `register`. Never assign `textarea.value`: it skips both. The fallback (jsdom) is `setRangeText` plus an `input` event.
  - Shortcuts on the textarea: Ctrl/⌘+B / I / K (`isModShortcut` + `modShortcutLabel` in `platform.ts`), and Enter inside a list item starts the next one (Enter on an empty item ends the list).
  - The toolbar is one Tab stop (roving tabindex, arrows / Home / End). Its buttons `preventDefault` on mousedown, so a click keeps the textarea's focus and selection. The Write panel has `tabIndex={-1}`, so Shift+Tab goes from the textarea straight to the toolbar.

## `DatePicker`

- **Value:** controlled and string-based. `value` / `onChange` carry `YYYY-MM-DD` (`''` when empty), the API's shape, so callers never touch `Date`.
- **`minDate`:** disables earlier days (`startOfToday()` for fields that can't be in the past).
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
