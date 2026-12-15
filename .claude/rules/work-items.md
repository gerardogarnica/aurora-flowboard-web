---
paths:
  - "src/features/work-items/**"
---

# Work items feature

## Dates

- **`estimatedCompletionDate`** is date-only (`YYYY-MM-DD`). It goes through `DatePicker` with `minDate={startOfToday()}` in both `WorkItemSidebar` and `CreateWorkItemModal`.
- **Every other date** (`createdOnUtc`, `updatedOnUtc`, `completedOnUtc`, activity timestamps) is a UTC timestamp.
- Both shapes render with `formatDate` / `formatDateTime`.

## Detail and activity endpoints

`GET /v1/flowboard/work-items/:code` returns the scalars plus `tags` and `availableTransitions`, **not** the activity. The four activity collections live under the work item's **GUID** (`workItemId` from the detail), not its code:

```
GET /v1/flowboard/work-items/:workItemId/{comments|time-entries|state-history|change-logs}?page=&pageSize=
```

- All four return `PagedResult<T>`.
- `page` is 1-based; `pageSize` defaults to `ACTIVITY_PAGE_SIZE` (20).
- `page <= 0`, `pageSize <= 0` and `pageSize > 100` are **400** (no clamp), so never build a page below 1.
- A page past the end is **200 with `items: []`** and the real `totalCount`. `PagedPanel` (`shared/components/`) uses that to fall back to the last page with rows.
- 404 = the item doesn't exist or the user isn't a member.
- **Newest-first.** Render as received; re-sorting would only order one page.

`WorkItemActivitySections` fetches each tab lazily: the hooks are `enabled` only while their tab is active and use `keepPreviousData`. The tabs carry no count badges, because the detail has no counters and fetching all four would undo the lazy loading.

## Comments (spec: `docs/specs/work-item-comments.spec.md`)

- **Writes:** `POST` / `PUT …/comments/:commentId` / `DELETE` (soft) all answer **202 with no body**, already persisted.
- **Add isn't optimistic:** the new id isn't returned, so it refetches and jumps to page 1.
- **Edit and delete are optimistic:** they patch every cached page and roll back on error. A 404 means the comment was already deleted, so they toast without "reverted".
- **Board counter:** add and delete invalidate the board (`commentCount`); edit doesn't.
- **Who can edit:** only the author (`authorId === user.id`), and only when `canComment`. A `Cancelled` work item still takes comments.
- **Avatars:** use the API's `authorInitials`, never initials derived from `authorFullName`.

## Viewer role (spec: `docs/specs/viewer-read-only-work-items.spec.md`)

- **Read-only except comments.** The backend answers **403** `WorkItem.ViewerCannotModify` to every work-item write from a project `Viewer` (create, field edits, move, assign/unassign, tags, time entries); comments stay open. `ProjectBoardPage` folds `isProjectViewer` into `canEdit`, so the detail renders read-only.
- **Never an assignee.** Assigning to a Viewer is **400** `WorkItem.AssigneeIsViewer`. `AssigneeSelect` drops Viewers from its options but still labels a current Viewer assignee (members keep their assignments when re-added as Viewer).
- **Stale roles:** on a 403/400, `useOptimisticWorkItemMutation` and `useCreateWorkItem` also invalidate the project detail (`mayBeStaleProjectRole`), so the UI catches up with a role that changed under it.

## Age in state and cross-project lists (spec: `docs/specs/dashboard.spec.md`)

- **Age:** `utils/work-item-age.ts` is the only source of days (full 24-hour blocks from `enteredCurrentStateOnUtc`) and color (in flight: gray 0-3, amber 4-6, red 7+; backlog always gray). Render it with `WorkItemAgeBadge`. On the board the stage comes from `column.stage`; without the field the card shows no age.
- **Moves restart the age:** both move hooks set `enteredCurrentStateOnUtc` in the optimistic patch; the rollback restores it.
- **My work and My Issues** share `MY_WORK_TABS`, `MyWorkTabs`, `WorkItemList` and `useWorkItemSearch`. The tab (`?tab=`) and page (`?page=`) live in the URL, written with `replace`.
- **Milestone pill:** `MilestoneTag` renders a milestone the same way on board cards, list rows and the Home's portfolio; size it with `className`, never restyle it locally. Extra data (progress, date) goes beside the pill, not inside it.
- **A row opens the board** (`getWorkItemBoardPath`, `?selected=CODE`), because `WorkItemDetailModal` needs the board's columns.
- **Scope:** `GET /work-items` covers open items of the user's Active and Maintenance projects, so an item of a Completed project is reached only through its board.

## Mutations

Every work-item mutation writes a change-log entry, so every mutation hook is built on `useOptimisticWorkItemMutation`. It invalidates the activity prefix, the detail and the board; without that, the Change Log and State History tabs go stale. Inactive tabs refetch when reopened. The board's drag-and-drop move (`useMoveBoardWorkItem`) takes the work item per call, so it builds on the same `workItemPatches` / `workItemInvalidations` helpers instead.

## Fields

- **Estimated points:** must be > 0 (the backend's `GreaterThan(0)`, on create and update) and at most `ESTIMATED_POINTS_MAX_DIGITS` (5) digits. Both `CreateWorkItemModal` and the sidebar editor feed input through `sanitizeEstimatedPoints`. It's a text input with `inputMode="numeric"`: a `type="number"` ignores `maxLength` and lets `0`, `1e5` and `-3` through.
- **Editors inside the detail modal:** an editor that handles Escape must `stopPropagation()`, or Escape also closes the work-item Dialog (`InlineEditText`, `WorkItemDescription`, the comment editor and the sidebar points editor all do). With a `RichTextEditor`, handle keys through its `onKeyDown` (the wrapper), so Escape also works from the toolbar.
- **Limits:** `WORK_ITEM_TITLE_MAX_LENGTH` (200), `WORK_ITEM_DESCRIPTION_MAX_LENGTH` (20000) in `constants/work-item-display.ts` and `COMMENT_MAX_LENGTH` (4000) in `schemas/work-item-comment.schema.ts`, the API's limits. Over one, the API answers 400 with the limit in the message, which the mutation toast shows.

## Rich text: description and comments (FLW-32, FLW-58, FLW-59)

The API stores and returns both **verbatim**: Markdown (GFM) plus untrusted HTML, no format flag, no sanitizing (ADR 0002 in `aurora-flowboard-api`, `docs/architecture/adr/0002-rich-text-stored-raw.md`). Rendering and sanitizing are ours.
- **Show** with `RichTextContent`, **write** with `RichTextEditor` (a visual editor that reads and writes Markdown; see `ui-components.md`), both in `shared/components/`. Never render the text in a `<p>` with `whitespace-pre-wrap`, and never `dangerouslySetInnerHTML` anything that skipped `renderRichText`.
- **One pipeline:** `renderRichText` (`shared/lib/rich-text.ts`) is marked (`gfm`, `breaks`: plain text written before Markdown keeps its line breaks) then DOMPurify with an allow-list: no script/iframe/style/object/embed/form controls, no `on*`, `style`, `class` or `id`, no `javascript:` URLs, `data:` only on images; links open in a new tab with `rel="noopener noreferrer nofollow"`. Anything shown outside an editor goes through it. The visual editor parses with its own schema, which also drops whatever could run, and shares the `.rich-text` styles.
- **Never `trim()` rich text:** a first-line indent is a code block. Schemas check blankness with `hasRichTextContent` and length on the text as typed; submits send `normalizeRichText` (the API's `RichText.Normalize`: leading blank lines and trailing whitespace only). Compare normalized texts to decide whether an edit changed anything.
- **Editing never calls the API**; only Save / Ctrl/⌘+Enter does: one save, one PATCH, one change-log entry. The description no longer saves on blur.
