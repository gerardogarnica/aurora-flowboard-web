# Aurora Flowboard — Interface Design System

## Product Intent

**Who:** Professionals (developers, PMs, team leads) managing projects and work items. Purposeful, context-switching from other tools. Not leisure browsing — goal-oriented arrival.

**Feel:** Luminous and precise. Like the product name: Aurora (cool, ethereal clarity) + Flowboard (purposeful motion, structured streams). Not warm/cozy, not cold/sterile — focused and luminous.

---

## Direction

The visual identity sits at the intersection of a technical tool and a luminous brand. The neutral gray token foundation (shadcn default) is preserved — aurora color only appears as atmospheric accent, never as structural chrome. Color means something here; it is not decoration.

---

## Color World

Aurora borealis at midnight: deep near-black, cool teal (~210°), soft violet (~272°), crisp white, silver-gray.

### Aurora Accent Values (OKLCH)
```
Teal glow:   oklch(0.88 0.07 210 / 0.42)  — background radial, 22% 65%
Violet glow: oklch(0.86 0.05 272 / 0.34)  — background radial, 78% 22%
Wave teal:   oklch(0.78 0.10 205)          — SVG logomark arc 1
Wave violet: oklch(0.75 0.08 268)          — SVG logomark arc 2
```

### Token System
All structural tokens use the existing shadcn neutral palette (see `src/index.css`). Aurora values are applied only as:
- Background atmosphere on full-page views (radial gradients)
- The SVG logomark strokes

---

## Signature Element

**Aurora backdrop:** Two overlapping radial gradients (teal + violet, ~35–42% opacity) on the page background. Barely visible — felt rather than seen. Evokes the product name at key threshold screens (login, onboarding, empty states).

```css
background: radial-gradient(ellipse at 22% 65%, oklch(0.88 0.07 210 / 0.42) 0%, transparent 52%),
            radial-gradient(ellipse at 78% 22%, oklch(0.86 0.05 272 / 0.34) 0%, transparent 48%),
            oklch(0.985 0 0);
```

**SVG Logomark:** Two aurora-wave arcs on a dark (oklch(0.205 0 0)) rounded-square (rx=9). Arc 1 is teal, Arc 2 is violet at 0.65 opacity. 36×36px display size.

```tsx
function AuroraLogoMark() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="36" height="36" rx="9" fill="oklch(0.205 0 0)" />
      <path
        d="M8 22 Q11 12 16 15 Q21 18 26 9"
        stroke="oklch(0.78 0.1 205)"
        strokeWidth="1.75"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M8 27 Q12 19 16 21.5 Q20 24 26 16"
        stroke="oklch(0.75 0.08 268)"
        strokeWidth="1.25"
        strokeLinecap="round"
        fill="none"
        opacity="0.65"
      />
    </svg>
  )
}
```

---

## Depth Strategy

**Borders-only** — `ring-1 ring-foreground/10` (already on Card component). Appropriate for a dense, technical tool. No drop shadows on cards. Single `shadow-sm` allowed on full-page cards (login, modals) for minimal lift.

---

## Typography

**Font:** Geist Variable (`@fontsource-variable/geist`) — technical, precise, contemporary. Already loaded globally.

- Headings: `text-xl tracking-tight font-medium` (CardTitle defaults handle weight)
- Body / labels: default sans
- Field errors: `text-xs text-destructive`

---

## Spacing

Base unit: **4px (Tailwind default)**

| Context | Value |
|---|---|
| Label → input gap | `space-y-1.5` |
| Field → field gap | `space-y-4` |
| Card content top padding | `pt-4` / `pt-6` |
| Error banner bottom margin | `mb-5` |

---

## Error & State Patterns

### API Error Banner
```tsx
<div className="mb-5 rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
  {bannerError}
</div>
```
- 401 → `'Invalid email or password'`
- Other → `'Something went wrong. Please try again.'`

### Inline Field Error
```tsx
<p id="{field}-error" className="text-xs text-destructive">{error}</p>
```
With `aria-describedby` and `aria-invalid` on the input for accessibility.

### Loading Button
```tsx
<Button type="submit" className="w-full" disabled={isPending}>
  {isPending ? (
    <>
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Signing in…
    </>
  ) : (
    'Sign In'
  )}
</Button>
```
Label changes during load — not just a spinner swap.

---

## Border Radius

From `--radius: 0.625rem` base:
- Inputs / buttons: `radius-sm` (calc × 0.6)
- Cards: `radius-lg` (base)
- Modals / large overlays: `radius-xl` (calc × 1.4)

---

## Full-Page Centered Layout (Login / Onboarding)

```tsx
<div className="min-h-screen flex items-center justify-center px-4" style={{ background: AURORA_BACKGROUND }}>
  <Card className="w-full max-w-sm shadow-sm">
    ...
  </Card>
</div>
```

- `max-w-sm` for single-column auth/onboarding forms
- `px-4` ensures mobile padding
- Aurora backdrop applied via inline `style` (not Tailwind arbitrary — gradient is too complex)

---

## Sidebar Collapse

State lives in `ProtectedLayout` as `useState(false)` — passed as `collapsed` prop to `Sidebar` and `onToggleSidebar` + `collapsed` to `TopNavbar`. No global store needed.

**Widths:** expanded `w-60`, collapsed `w-14`. Animated with `transition-[width] duration-200 ease-in-out` on the `<aside>`.

**Toggle button:** `PanelLeft` Lucide icon in `TopNavbar`, left of the breadcrumb. Same hover style as other navbar controls: `hover:bg-black/[0.04]`.

**Collapsed sidebar rules:**
- Org header: logo only, `flex justify-center`
- Nav items: `justify-center p-2`, icon only — label and badge hidden
- Projects section label + `+` button: hidden
- "All projects" link: `FolderOpen` icon only, centered — same pattern as nav items
- Project rows: glow dot only, centered
- Workspace label: hidden; icons still show via `NavItem collapsed`
- Footer: avatar only, centered

**`title` tooltip:** All collapsed items use `title={collapsed ? label : undefined}` so the browser native tooltip reveals the label on hover — no extra dependency.

**`NavItem` collapsed shape:**
```tsx
collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-1.5'
// label and badge rendered only when !collapsed
```

---

## Top Navbar

**Layout:** `h-11 shrink-0 border-b border-border flex items-center px-5 gap-4` — sits above `<main>` inside a `flex flex-col overflow-hidden` wrapper. The sidebar and this column wrapper are siblings in the root `flex h-screen overflow-hidden` shell.

```tsx
// ProtectedLayout shell
<div className="flex h-screen overflow-hidden">
  <Sidebar />
  <div className="flex-1 flex flex-col overflow-hidden">
    <TopNavbar />
    <main className="flex-1 overflow-auto p-8">
      <Outlet />
    </main>
  </div>
</div>
```

**Breadcrumb (left):** Route-aware via `useLocation`. Map of `pathname → string[]` segments. All but the last segment use `text-muted-foreground`; last uses `text-foreground font-medium`. Separator: `text-muted-foreground/50` slash.

```tsx
const BREADCRUMBS: Record<string, string[]> = {
  '/dashboard':  ['Workspace', 'Home'],
  '/projects':   ['Workspace', 'Projects'],
  // ...
}
```

**Search input (right):** Visual-only — not a real `<input>`, just a styled div with the `Search` Lucide icon. `h-7 px-2.5 rounded-md border border-border bg-muted/40 text-sm text-muted-foreground w-48`. No keyboard shortcut badge.

**User avatar (right):** Identical to sidebar footer — `w-7 h-7 rounded-full bg-secondary`, initials from `useAuthStore` `user.fullName`, `text-[11px] font-semibold text-secondary-foreground`. No role label, no dropdown.

---

## Components Built

| Component | Location | Notes |
|---|---|---|
| LoginPage | `src/features/auth/components/LoginPage.tsx` | Full auth form with aurora backdrop + logomark |
| AuroraLogoMark | Inside LoginPage | Inline SVG, reusable — extract if used elsewhere |
| useLogin | `src/features/auth/hooks/useLogin.ts` | React Query mutation, stores token, navigates on success |
| auth.service | `src/features/auth/services/auth.service.ts` | POST /auth/login via axiosInstance |
| Sidebar | `src/app/layout/Sidebar.tsx` | See sidebar patterns below |
| DashboardPage | `src/features/dashboard/components/DashboardPage.tsx` | Greeting + MyWorkSection + ProjectsOverview |
| MyWorkSection | `src/features/dashboard/components/MyWorkSection.tsx` | Filter tabs + work item list |
| ProjectsOverview | `src/features/dashboard/components/ProjectsOverview.tsx` | 3-col project health cards |
| TopNavbar | `src/app/layout/TopNavbar.tsx` | Breadcrumb + search + user avatar; see top navbar patterns |
| ProjectComponentsSection | `src/features/projects/components/ProjectComponentsSection.tsx` | Components tab content — see "Admin List — Inline Rename + Destructive Confirm" below |
| AddComponentModal | `src/features/projects/components/AddComponentModal.tsx` | Single-field create modal |
| WorkItemCommentCard / WorkItemCommentComposer | `src/features/work-items/components/` | Comments tab rows and composer — see "Comment Thread" below |
| WorkItemCard | `src/features/projects/components/WorkItemCard.tsx` | Board card, shared by the column view and the swimlanes — see "Board Card" below |
| BoardGroupByControl | `src/features/projects/components/BoardGroupByControl.tsx` | Tab-row trailing control — see "Board Swimlanes" below |
| BoardSwimlanes | `src/features/projects/components/BoardSwimlanes.tsx` | Grouped board — see "Board Swimlanes" below |
| BoardFilterBar / BoardNoMatches | `src/features/projects/components/BoardFilterBar.tsx` | Tab-row multi-select filters + "no matches" notice — see "Board Filters" below |

---

## Sidebar

**Layout:** `w-60`, `bg-sidebar`, `border-r border-sidebar-border`. Same background as canvas — separation via border only, no color contrast. `flex flex-col h-screen` with user footer pinned via `mt-auto`.

**Hover / active backgrounds:** Neutral dark overlays, not token colors.
- Hover: `hover:bg-black/[0.04]`
- Active: `bg-black/[0.07]` + `font-medium`

This works regardless of sidebar hue and avoids the blue tint that `bg-sidebar-accent` introduces.

**Section labels:** `text-[10px] font-semibold tracking-widest text-muted-foreground uppercase` — whisper-quiet, purely structural.

**Org header:** `w-8 h-8 rounded-lg bg-primary` square with custom SVG icon (not initials). Org name in `text-sm font-semibold`, subtitle in `text-xs text-muted-foreground`.

**User footer:** Avatar circle with user initials from `useAuthStore`, name + email truncated, notification bell with `bg-primary` count badge. Pinned with `mt-auto border-t border-sidebar-border`.

---

## Project Status — Glow Dot

The sidebar project list shows only `active`, `on_hold`, and `draft` statuses. `completed` and `archived` are hidden but counted in "All projects".

**Active** — full glow dot: colored center + 25% opacity ring of same color.
```tsx
<span className="relative flex items-center justify-center w-3.5 h-3.5 shrink-0">
  <span className="absolute inset-0 rounded-full opacity-25" style={{ backgroundColor: color }} />
  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
</span>
```

**On Hold** — gray dot: same structure but slate-400 replaces project color. Text at `/50` opacity.
```tsx
<span className="relative flex items-center justify-center w-3.5 h-3.5 shrink-0">
  <span className="absolute inset-0 rounded-full opacity-20 bg-slate-400" />
  <span className="w-2 h-2 rounded-full bg-slate-400" />
</span>
```

**Draft** — hollow dashed ring in project color. Text at `/50` opacity + `italic`.
```tsx
<span className="w-2.5 h-2.5 rounded-full border border-dashed shrink-0" style={{ borderColor: color }} />
```

Text treatment per status on the row:
```tsx
project.status === 'on_hold'  → 'text-sidebar-foreground/50'
project.status === 'draft'    → 'text-sidebar-foreground/50 italic'
default (active)              → 'text-sidebar-foreground/80'
```

---

## Dashboard Layout

**Shell:** `ProtectedLayout` = `Sidebar` (fixed left) + `<main className="flex-1 overflow-auto p-8">`. Content max-width `max-w-5xl` on the dashboard page itself.

**Greeting header:** Time-aware (`Good morning/afternoon/evening, {firstName}`), date via `toLocaleDateString('en-US', { weekday, month, day })`, muted subtitle.

---

## My Work — Filter Tabs

Tabs: In Progress · Due Today · Overdue · Done this week. Client-side filter on `status` field of mock/real work items.

**Active tab:** `border-b-2 border-primary text-foreground font-medium -mb-px` (sits on top of the section's `border-b border-border`).
**Inactive tab:** `border-b-2 border-transparent text-muted-foreground hover:text-foreground`.
**Count pill:** `bg-primary/10 text-primary` when active, `bg-muted text-muted-foreground` when inactive.

Work item row: `priority dot` + `title` + `project tag (dot + name)` + `due date chip`.
- Priority dots: red (high), amber (medium), slate (low) — 8px solid circles.
- Due date chip: `bg-red-50 text-red-600` for overdue, `bg-amber-50 text-amber-700` for today, plain muted for future.

---

## Project Overview Cards

3-column grid, `border border-border rounded-lg p-4` — no shadows (borders-only depth strategy).

Card anatomy:
1. Row: `GlowDot` + project name + `Active` badge (`bg-emerald-50 text-emerald-600 rounded-full text-[10px]`)
2. Stat row: `Open N  Closed N` in `text-xs text-muted-foreground` with value in `text-foreground font-medium tabular-nums`
3. Progress bar: `h-1 bg-muted rounded-full` container, fill `style={{ width: pct%, backgroundColor: project.color }}`
4. Footer: overlapping member avatar initials (`-space-x-1.5`, `border-2 border-background`) + `% done` right-aligned

Avatar initials use rotating color classes: `bg-violet-100 text-violet-700`, `bg-sky-100 text-sky-700`, `bg-emerald-100 text-emerald-700`, `bg-rose-100 text-rose-700`, `bg-amber-100 text-amber-700`.

---

## Permission-Gated Role/Status Control

Pattern for an inline control that changes a sensitive field (role, permission tier) with three viewer-dependent states — used on `PeoplePage` (`src/features/people/components/PeoplePage.tsx`) for role assignment.

**States:**
1. **Editor, editing someone else** — `DropdownMenu` trigger styled as a bordered pill (`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md border border-border cursor-pointer hover:bg-muted/50`) with a `ChevronDown`. Same visual family as `StatusBadge`'s dropdown trigger, but pill-shaped with a visible border instead of a colored badge, since role isn't a status-with-semantic-color.
2. **Editor, editing their own row** — identical pill shape but `cursor-not-allowed`, `border-border/60` (softer), wrapped in a `Tooltip` (locally scoped `TooltipProvider`, not global — see `WorkItemActivitySections` for the same convention) explaining why it's inert. Never hide the control — showing it disabled communicates the boundary better than omitting it.
3. **Non-editor (read-only viewer)** — plain `Badge variant="outline"`, no interactivity, no hover affordance. Visually distinct from state 1 (no border-pill hover, no chevron) so it doesn't look clickable.

**Asymmetric confirmation:** not every value change carries the same weight. Low-consequence transitions (promote/grant) apply immediately with an optimistic update; high-consequence transitions (demote/revoke) route through a confirm `Dialog` (`showCloseButton={false}`, same shape as `StatusBadge`'s status-change dialog) before committing. Decide per-value, not per-control — the same dropdown branches its commit path based on which option was picked:

```tsx
const handlePick = (next: Role) => {
  if (next === current) return
  if (next === 'Member') setPendingValue(next)   // demotion — confirm first
  else onSelect(next)                             // promotion — immediate
}
```

**Loading state:** while the mutation is in flight, swap the control for inert text with a `Loader2` spinner showing the *current* (pre-change) value — don't show the dropdown or a skeleton, so the row doesn't jump.

---

## Tooltip-Labeled Icon Action Button

Pattern for a small icon-only button that performs an action directly (not a menu) — used for "Add member" / "Remove member" in `ProjectDetailsModal.tsx` (`src/features/projects/components/ProjectDetailsModal.tsx`).

**Why a filled resting background:** `variant="ghost"` (transparent until hover) is invisible at rest and reads as decoration, not an affordance — icon-only controls need a resting background so they're discoverable without hovering first.

- **Neutral/add action:** `Button variant="secondary" size="icon-xs"` — filled with the neutral `secondary` token, no new hue introduced.
- **Destructive/remove action:** `Button variant="destructive" size="icon-xs"` — already-defined `bg-destructive/10 text-destructive hover:bg-destructive/20`, semantically correct and visible at rest.
- Never `variant="ghost"` for a standalone icon-only action button — reserve ghost for icon buttons that live inside an already-obvious control cluster (e.g. a dialog's close `X`).

**Tooltip wiring:** wrap the `Button` in `Tooltip` from `@/components/ui/tooltip`, passing the button as `TooltipTrigger`'s `render` prop (no separate `TooltipTrigger` children) — same convention as `SelfRoleControl` in `PeoplePage.tsx`:
```tsx
<Tooltip>
  <TooltipTrigger render={<Button variant="secondary" size="icon-xs" aria-label="Add member" onClick={...}><Plus className="w-3.5 h-3.5" /></Button>} />
  <TooltipContent>Add member</TooltipContent>
</Tooltip>
```
One `TooltipProvider` wraps the whole section that contains these buttons (not one per button) — same convention as `WorkItemActivitySections`. Tooltip text states the action, not a generic label — e.g. `Remove {fullName}`, not just "Remove".

Also used for the project-board header adornment (`ProjectBoardPage.tsx`, `PageHeader`'s `titleAdornment`): `Settings` icon + `Button variant="secondary" size="icon-xs"` + tooltip "Configure project" — opens `ProjectDetailsModal`, admin-only. Replaced the earlier plain `<button>` + native `title` attribute + `Info` icon ("View project details"); the icon and label should always describe what the trigger actually does, not just that it opens "details".

---

## Member Avatar Stack

Reusable component: `MemberAvatarStack` (`src/shared/components/MemberAvatarStack.tsx`). Props: `members: { userId, fullName, initials }[]`, `max?: number` (default 3). Renders overlapping `-space-x-1.5` circles (`w-6 h-6 rounded-full text-[10px] font-semibold`), each colored via `MEMBER_BG[avatarIndex(userId)]` from `src/shared/constants/avatar-colors.ts` — color is a **hash of `userId`**, not list position, so the same person always gets the same color everywhere in the app. Overflow beyond `max` collapses into a `+N` circle (`border-2 border-background bg-muted text-muted-foreground`).

Each avatar's name reveals via the real `Tooltip` component (not a native `title` attribute) — same `render`-prop pattern as the icon action buttons. The component wraps itself in its own local `TooltipProvider` rather than relying on an ambient one, since it's consumed from pages that may not already have one (`ProjectsPage.tsx`'s card grid has none). The `+N` overflow circle also gets a tooltip, listing the hidden members' names comma-separated — it used to have no hover affordance at all.

Used in `ProjectsPage.tsx` (`ProjectCard` footer) and `ProjectBoardPage.tsx` (`PageHeader` subtitle line, next to Kind/Prefix/description/item-count, gated on `project.members.length > 0`). Each circle is a `UserAvatar` (below).

### UserAvatar — one avatar, one color per person

`UserAvatar` (`src/shared/components/UserAvatar.tsx`, `userId` + `initials` + `size` `sm` 24px | `md` 28px | `lg` 40px) is **the** avatar for anyone known: board cards, swimlane headers, assignee select, comments and composer, People rows, project members, work-item assignee and reporter, the Sidebar footer and the Profile header. Saturated `MEMBER_BG[avatarIndex(userId)]` (`-500` background, white text): the same person has the same color on every screen, including you. `UnassignedAvatar` (muted circle + `User` icon) is the only neutral one. It spreads extra props onto its `<span>`, so it can be a Tooltip trigger (`render={<UserAvatar … />}`). Before this, People used a pastel palette with a different hash and several surfaces drew neutral gray circles — the same user showed up in up to three different colors. Initials always come from the API, never from the full name.

---

## Route Tabs

Reusable component: `RouteTabs` (`src/shared/components/RouteTabs.tsx`). Props: `tabs: { label, path }[]` — each tab is a real route (`NavLink`), not client-only state, so the active tab is deep-linkable/bookmarkable and survives a refresh. Underline style: active `border-b-2 border-primary text-foreground font-medium -mb-px`, inactive `border-b-2 border-transparent text-muted-foreground hover:text-foreground` — same visual language as the (now superseded) "My Work — Filter Tabs" pattern. The tab row sits in its own `px-8 border-b border-border shrink-0` wrapper directly under `PageHeader`, so the active tab's underline appears to cut into that border.

First used on the project page (`ProjectBoardPage.tsx`, route `/projects/:id/:tab`) for "Board" / "Components" / "Milestones". `/projects/:id` with no tab segment redirects to `/projects/:id/board` via `<Navigate to="board" replace />`.

`Board` renders the board columns; `Components` renders `ProjectComponentsSection` and `Milestones` renders `ProjectMilestonesSection` — both real, both built on the Admin List pattern below. The old `MilestonesPlaceholder` (icon + label + "Coming soon", `py-24`) is gone; no tab is a placeholder any more.

`PageHeader`'s title/subtitle/avatars/titleAdornment stay identical across all tabs (project-level grounding shouldn't disappear when switching tabs), but its primary `action` button is now **tab-dependent** — this was a deliberate change from the original "PageHeader stays identical across all tabs" rule, made once Components became a real feature with its own primary create action:
```tsx
const headerAction =
  activeTab === 'board'
    ? { label: '+ New issue', onClick: ..., disabled: !canAddWorkItems, title: ... }
    : activeTab === 'components' && isProjectAdmin
      ? { label: '+ Add component', onClick: () => setIsAddComponentOpen(true) }
      : activeTab === 'milestones' && isProjectAdmin
        ? { label: '+ Add milestone', onClick: () => setIsAddMilestoneOpen(true) }
        : undefined
```

---

## Editable Multiline Field (Textarea Inline-Edit)

Pattern for click-to-edit on a longer, multiline field — used for work-item description in `WorkItemDetailModal.tsx`. **Built with the shared `InlineEditText`** (`src/shared/components/`, `multiline allowEmpty`), the same component that powers the single-line title and the component rename — this section describes its multiline mode.

**Read mode:** a real `<button>` (block, full line width, `text-left`, `whitespace-pre-wrap`) so it's reachable with Tab and opened with Enter/Space — never a `<p onClick>`, which a keyboard can't reach. Hover affordance `-mx-1 px-1 rounded-md hover:bg-muted/50 transition-colors` plus a `focus-visible:ring-3 ring-ring/50` focus ring. Falls back to a muted placeholder sentence (e.g. `"No description provided."`) when empty; the placeholder is part of the button, so it's clickable too. When the viewer can't edit, plain text with no hover treatment.

**Edit mode:** shadcn `Textarea` (`min-h-32 max-h-64 resize-none` — fixed height with internal scroll, not auto-grow), `autoFocus` with the caret at the **end** (editing a long text is usually a tweak; the single-line mode selects all instead). Escape `stopPropagation`s so it doesn't also close the surrounding Dialog, and focus returns to the read-mode button.

**On failure:** pass `onCommit={(v) => mutation.mutateAsync(v)}` — if the save is rejected, the editor reopens with the user's draft (the mutation hook has already rolled back and toasted), instead of the text being lost.

**Confirm/cancel keys differ from the single-line pattern** because `Enter` must stay available for inserting a newline:
- `Ctrl+Enter` / `Cmd+Enter` → commit
- `Escape` → cancel, revert to last-saved value
- `onBlur` → commit (same as `EditableTitle`, for users who click away instead of using the shortcut)

**Empty is a valid value** for a multiline field like this (unlike the title, which rejects an empty commit) — clearing the textarea and confirming saves it as an empty string.

**Character counter:** a max-length constant (not enforced via `maxLength` on the element — typing and pasting are never blocked) with a small counter (`4,012/4,000`, `tabular-nums`) right-aligned under the textarea, `text-xs text-muted-foreground` normally. **Over the limit, saving is refused**: the counter turns `text-destructive` and reads `Too long to save · 4,012/4,000`, the textarea gets `aria-invalid`, and Ctrl/⌘+Enter or blur leave the editor open with the text intact. Before, the over-limit text was sent anyway, rejected by the backend, rolled back — and lost with the editor already closed.

**Mutation scope:** unlike `EditableTitle` (which also optimistically patches the `project-board` query so the board card's title updates live), a field not shown on board cards only needs to patch its own `['work-item', code]` query — no need to touch `project-board`.

---

## Admin List — Inline Rename + Destructive Confirm

Pattern for a compact admin-managed list where each row has a renamable name, a status pill, and a one-way destructive action — used for `ProjectComponentsSection.tsx` (`src/features/projects/components/`), the Components tab content. The go-to shape whenever a feature needs "a short list of named things an admin creates/renames/retires" — reach for this before inventing a new list treatment.

**Table shell:** the shared `DataTable` (`src/shared/components/`) — pass `gridClassName={ROW_GRID}`, `columns`, the query flags, one `skeletonRow`, and `<ErrorState>` / `<EmptyState>` for the error and empty slots; each row still renders its own `ROW_GRID` div. What it draws: `border border-border rounded-lg overflow-hidden` wrapping a header row (`bg-muted/30 border-b border-border`, `text-[10px] font-semibold tracking-widest text-muted-foreground uppercase` labels) and `divide-y divide-border/60` rows. Grid template is per-content, not fixed: `ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_104px_100px_40px] items-center gap-4 px-4'` (name flexible, status/date fixed, actions column just wide enough for one icon button).

**Section intro line:** a single `text-sm text-muted-foreground` sentence above the table explaining what the list is for, with 2–3 concrete examples in quotes (e.g. `"Internal API"`, `"Client Portal"`) — always visible, not just in the empty state, since it doubles as the tab's orientation copy. Kept deliberately short (one sentence) so it doesn't compete with the table.

**Status pill:** reuse the exact visual formula from `ProjectsPage`'s `StatusBadge` (`text-xs font-medium px-1.5 py-0.5 rounded-full`, `bg-emerald-50 text-emerald-600` for the "good" state, `bg-muted text-muted-foreground` for the terminal/inactive state) — but render it as a **plain, non-interactive span**, not a dropdown trigger. `StatusBadge` uses a dropdown because a project status has several valid forward transitions; a component only has one, one-way transition (Active → Retired), so that transition gets its own explicit destructive button instead of hiding behind a badge click.

**Inline rename:** the shared `InlineEditText` (single-line) on the name — a focusable `<button>` with the `-mx-1 px-1 rounded-md hover:bg-muted/50` affordance only when editable, select-all on entering edit mode, `Enter` commits, `Escape` cancels, `onBlur` commits, `maxLength` = the backend limit (`COMPONENT_NAME_MAX_LENGTH`, 50 — the create modal uses the same constant). Trimmed-empty or unchanged values are no-ops (don't fire the mutation). Only rendered as editable when the row is both admin-owned and in the "live" status — a retired/terminal row's name renders as plain muted text with no hover treatment, signaling it's no longer actionable.

**Destructive one-way action:** a semantically-named icon (`Archive`, not `Trash`/`X` — this is a soft decommission, not a delete) in a `variant="destructive" size="icon-xs"` button, tooltip reads `Retire {name}`, wrapped in the same confirm-`Dialog` shape as `MemberRow`'s remove button (`showCloseButton={false}`, title asks the yes/no question, description names the row in `font-medium text-foreground` and states the consequence including "This can't be undone"). The action button is omitted entirely (not just disabled) once the row is already in its terminal status — nothing left to do to it.

**Sort:** live/active rows first, then terminal/retired rows, each group newest-created first — so the actionable items surface at the top without needing a client-side filter toggle.

**Date column:** plain `formatDate` (`month: 'short', day: 'numeric', year: 'numeric'`, same helper duplicated locally as in `ProjectDetailsModal`), wrapped in a `Tooltip` that reveals the full `formatDateTime` for both created and updated timestamps on hover — gives fidelity without spending a column on it.

**Data mutations:** list mutations (create/rename/retire) follow the existing optimistic-update convention (`useUpdateProjectStatus`, `useUpdateWorkItemTitle`) — `onMutate` patches the list query directly, `onError` rolls back via the returned `previous` snapshot and shows a toast, `onSettled` invalidates to reconcile with the server. Create doesn't need optimism (the modal's pending state already covers it) — just invalidate on success.

---

## Create Modal — Close Button, Footer, Submit Gating

Baseline convention every "Create X" modal now follows, unified across `CreateUserModal.tsx` (people), `AddComponentModal.tsx` (projects), `CreateWorkItemModal.tsx` (work-items), and `CreateProjectModal.tsx` (projects, multi-step). `AddComponentModal`/`CreateUserModal` were the reference — `CreateProjectModal`/`CreateWorkItemModal` were retrofitted to match; treat any new create modal as needing all three pieces below, not just whichever one is top of mind.

**Close button:** always let `DialogContent` render its default native `X` (top-right, `variant="ghost" size="icon-sm"`, absolutely positioned `top-2 right-2`). Never pass `showCloseButton={false}` on a create/edit modal — that was previously used on `CreateProjectModal`/`CreateWorkItemModal` and made them the odd ones out; the only modals that legitimately hide it are confirm dialogs that need a forced Cancel/Confirm choice (e.g. the retire/remove confirm `Dialog`s in `ProjectComponentsSection.tsx` / `ProjectDetailsModal.tsx`).

**Header content sharing the top-right corner:** if a modal's `DialogHeader` puts something in the top-right (like `CreateProjectModal`'s "Step X of 2" indicator), give that row extra right padding (`pr-8`) — the native close button is absolutely positioned and will otherwise sit at the same coordinates as `DialogContent`'s own `p-4` padding boundary, overlapping any flush-right header content.

**Footer button grouping:** Cancel always sits directly beside the primary action, both right-aligned as one group (`justify-end`) — never split with Cancel pinned to the far left and the primary action(s) pinned to the far right (`justify-between`). This applies even to multi-button wizard footers: `CreateProjectModal`'s Step 2 footer is `Cancel · Back · Create Project` all in one right-aligned row, not `Cancel` isolated on the left. Cancel is `variant="outline"` (never `variant="ghost"` — ghost reads as a low-emphasis text link and was the main visual inconsistency users noticed), and no footer button takes `size="sm"` — all use the `Button` default size, matching `AddComponentModal`/`CreateUserModal` which never pass a `size` prop.

**Submit disabled until required fields are valid** (not just until pending) — `CreateWorkItemModal`'s `isValid = data.title.trim().length > 0` piped into `disabled={!isValid || isPending}` was the reference. Two shapes depending on the form's state management:
- **Plain `useState` form** (`AddComponentModal`, `CreateProjectModal`, `CreateWorkItemModal`): compute a local `isValid` boolean from the raw field state (e.g. `name.trim().length > 0`) and pass it straight into the submit button's `disabled`.
- **react-hook-form + zod form** (`CreateUserModal`): don't flip `mode` to `'onChange'` just to get a live `formState.isValid` — that would also change when inline field errors first appear (currently only after a submit attempt), which is a separate UX decision nobody asked for. Instead watch the whole form with `useWatch({ control })` and re-run the same schema against it: `const isFormValid = createUserSchema.safeParse(allValues).success`, then `disabled={!isFormValid || isPending}`. Keeps submit-gating and error-display timing independently controllable.

---

## Board Card — Secondary Metadata Tags (Milestone, Component)

Pattern for surfacing optional, secondary metadata fields on `WorkItemCard` (`ProjectBoardPage.tsx`) without competing with the card's primary signals (type icon, code, priority, title, assignee). First used for `item.component`; `item.milestone` added later, same footer.

**Two tags, two different treatments — Milestone is filled, Component is outline:**
```tsx
// Milestone — via the shared MilestoneTag helper (see below)
<Badge
  variant="secondary"
  className="gap-1 border-transparent bg-indigo-50 text-indigo-600 font-normal"
>
  <MilestoneIcon className="w-3 h-3 shrink-0" />
  <span className="min-w-0 truncate">{item.milestone}</span>
</Badge>

// Component
<Badge
  variant="outline"
  className="min-w-0 shrink truncate border-border/60 font-normal text-muted-foreground"
>
  {item.component}
</Badge>
```
- **Component** reuses the same `Badge variant="outline"` formula already used for Tags (`WorkItemSidebar.tsx`) and role (`ProjectDetailsModal.tsx`), softened for a denser card: `border-border/60` (softer than the default `border-border`) and `font-normal text-muted-foreground` (default outline badge is `font-medium text-foreground`, which would compete with the card's bold title) — whisper, not shout.
- **Milestone** is deliberately *not* outline — a soft-filled pill (`bg-indigo-50 text-indigo-600`, the same `bg-*-50 text-*-600` formula used by every status pill in the app: `STATUS_BADGE` in `ProjectsPage.tsx`, `MILESTONE_STATUS_BADGE`) plus a small leading icon, so the two tags read as distinct field types at a glance rather than two grey chips. Color choice matters here: `indigo` was picked *because* it's unused elsewhere on this exact card — `TYPE_CONFIG` already claims violet/red/blue/amber for the type icon, and `PRIORITY_BARS` claims slate/amber/orange/red for priority. Check both before reusing a hue for a new card-level element.
- The icon+text combo inside a `Badge` needs the truncation split across two elements to be reliable: `truncate` directly on an `inline-flex` Badge doesn't ellipsize cleanly when it has more than one child (icon + text), so the text goes in its own `<span className="min-w-0 truncate">` and the Badge itself just gets `min-w-0` (plus `shrink` or `max-w-full self-start`, context-dependent — see `MilestoneTag` below). Component has no icon, so `min-w-0 shrink truncate` directly on the Badge is fine as-is.

**Placement:** footer, left of the assignee avatar (right-aligned) — `tags left, actor right` mirrors the card's header row convention (type/code left, priority right). Each tag wrapped in its own `Tooltip` (`Milestone: {name}` / `Component: {name}`) for parity with the priority/assignee tooltips.

**One row when they fit, two rows only when they'd collide.** Cramming both tags onto a single `flex` row makes each shrink to fit the other, and a long milestone name plus a long component name both get chopped to a handful of characters — the layout that looks fine with one tag actively breaks with two. But *always* giving milestone its own row (regardless of whether component is present) is just as wrong the other way: with only a milestone and no component, that reserved second row is empty except the avatar, reading as a blank gap (see git history on this section for the two rejected intermediate designs). The rule that actually holds: split into two rows **only when both tags are present** — otherwise keep everything (the single tag, if any, plus the avatar) on one row, exactly like the original one-tag design.

```tsx
function MilestoneTag({ name, standalone }: { name: string; standalone: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Badge
            variant="secondary"
            className={cn(
              'gap-1 border-transparent bg-indigo-50 text-indigo-600 font-normal',
              standalone ? 'max-w-full min-w-0 self-start' : 'min-w-0 shrink',
            )}
          >
            <MilestoneIcon className="w-3 h-3 shrink-0" />
            <span className="min-w-0 truncate">{name}</span>
          </Badge>
        }
      />
      <TooltipContent>Milestone: {name}</TooltipContent>
    </Tooltip>
  )
}

// in WorkItemCard:
<div className="flex flex-col gap-1.5">
  {item.milestone && item.component && <MilestoneTag name={item.milestone} standalone />}

  <div className="flex items-center gap-2">
    <div className="min-w-0 flex-1 flex items-center overflow-hidden">
      {item.milestone && !item.component ? (
        <MilestoneTag name={item.milestone} standalone={false} />
      ) : item.component ? (
        <Badge variant="outline" ...>{item.component}</Badge>
      ) : null}
    </div>
    <Tooltip>...assignee avatar...</Tooltip>
  </div>
</div>
```
`standalone` exists because the two placements are different flex contexts: on its own row (a `flex-col` child) the badge needs `max-w-full self-start` to cap its width against the card instead of stretching; sharing the tags+avatar row (a `flex` child) it needs `shrink` instead, the same way Component's badge does. The `min-w-0 flex-1 flex items-center overflow-hidden` wrapper around the single tag slot is unchanged from the one-tag design — it reserves the leading space and pushes the avatar to the true right edge whether it's holding a tag or nothing.

**Scope:** board-card only. `SkeletonCard` (loading state) wasn't changed — its footer placeholder stays a single right-aligned circle, since the loading skeleton doesn't need to predict which tags the real card will have.

---

## Comment Thread — Borderless Rows, Aligned Composer, Author-Only Actions

Pattern for a conversational list inside a detail surface. Used for the Comments tab of the work-item detail modal: `WorkItemCommentCard.tsx`, `WorkItemCommentComposer.tsx` and `CommentCharCounter.tsx` in `src/features/work-items/components/`, assembled by `CommentsTab` in `WorkItemActivitySections.tsx`. Reach for it whenever people write short messages about a record: notes, replies, review remarks.

**Row: borderless, header on one line.** The user rejected the first version, which put each comment in its own `rounded-lg border` card with the avatar in a separate left column. Comments are a stream you read, not objects you manage; boxing each one made the tab look like a list of cards.
```tsx
<div className="flex flex-col gap-1">
  <div className="flex items-center gap-2 text-xs text-muted-foreground">
    <UserAvatar userId={authorId} initials={authorInitials} />            {/* w-6 */}
    <span className="ml-1 text-sm font-medium text-foreground truncate">{authorFullName}</span>
    <span className="shrink-0">{formatDateTime(createdOnUtc)}</span>
    {updatedOnUtc && <Tooltip>…(edited) → "Edited {formatDateTime(updatedOnUtc)}"</Tooltip>}
    {canManage && !isEditing && <DropdownMenu>…⋯ trigger with ml-auto…</DropdownMenu>}
  </div>
  <div className="pl-9"> {/* w-6 + gap-2 + ml-1 = 36px: starts under the name, clear of the avatar */}
    <RichTextContent text={content} className="text-sm" />  {/* Markdown, sanitized */}
  </div>
</div>
```
- Without borders, **spacing does the separating**: the rows sit in a `flex flex-col gap-5` list. `gap-3` ran the comments together once the borders were gone.
- The **name is `text-sm`** and the metadata stays `text-xs text-muted-foreground`, so author and time read as one line with a clear anchor.
- **`(edited)` is a tooltip trigger**, not bare text: hovering it reveals when the comment was edited. The row needs a `TooltipProvider` above it; `CommentsTab` wraps the whole tab in one.
- **Avatar initials come from the API** (`authorInitials`), never from the full name: the backend owns the initials rule.

**Composer: aligned with the thread.** It sits above the list, since comments arrive newest-first. It is `flex gap-3`: the viewer's `UserAvatar` (`user.initials ?? 'U'`), then a column holding a `RichTextEditor` (one bordered box: a toolbar row of ghost `icon-xs` buttons with hairline separators between groups, active formats in `bg-primary/10 text-primary`, over the text, which always looks as it will read; the avatar lines up with the toolbar) and a right-aligned footer row. 24px avatar + `gap-3` (12px) puts the editor at the same 36px indent as the comment text (`pl-9`), so the composer reads as the next entry in the thread, not a separate form.
- Text area (`RichTextEditor`'s `className`): `min-h-19 max-h-54` (about 3 to 10 lines, then it scrolls). The link field and the table actions open as an extra row under the toolbar, only while they apply.
- Comment composer at rest: a one-line `Textarea` (`min-h-9`) with the same placeholder. Focus expands it into the full editor, toolbar included.
- Footer, `flex items-center justify-end gap-3`, in this order: `CommentCharCounter` → shortcut hint (`{SUBMIT_SHORTCUT_LABEL} to send`, `text-xs text-muted-foreground/70`) → `Button size="sm"`.
- The submit button is disabled while the trimmed text is empty. While sending, its label changes (`Loader2` + "Commenting…"), per the Loading Button pattern.
- The whole composer is **omitted, not disabled**, when the viewer can't write. No explanatory text.

**Character counter: hidden until it matters.** `CommentCharCounter` renders nothing below `COMMENT_COUNTER_THRESHOLD` (3600 of 4000), then shows `3,812 / 4,000` (`tabular-nums`, `toLocaleString('en-US')`), turning `text-destructive` with "Too long to send" over the limit. Typing is never blocked. A permanent `0/4000` is noise on a field where almost nobody gets near the limit. This differs from `EditableDescription`'s always-on counter.

**Author-only actions: a `⋯` menu, ghost on purpose.** `DropdownMenu` with a `Button variant="ghost" size="icon-xs"` trigger (`ml-auto text-muted-foreground`, `aria-label="Comment actions"`), `DropdownMenuContent align="end"`. Items: **Edit** (`Pencil`) and **Delete** (`Trash2`, `variant="destructive"`).
- This is the documented exception to "never ghost for icon-only buttons": `⋯` is a well-known overflow affordance inside the row's own header, and a filled chip on each of your own comments would be louder than the comments.
- **Rendered only for the author**, and only when the surface is writable. Comments by others show nothing, not a disabled menu. That differs from the Permission-Gated Role Control pattern, where showing the boundary matters. Here there is nothing to explain: you simply can't edit someone else's words.
- **Hidden while that row is in edit mode.** After a Cancel, the row focuses the trigger again via a ref (`refocusTrigger` + effect).

**Inline edit: in place, one row at a time.** Edit swaps the text for the same editor and footer as the composer: hint `{SUBMIT_SHORTCUT_LABEL} to save · Esc to cancel`, then **Cancel** (`outline`, `sm`) and **Save** (`sm`).
- **Save** is disabled while the trimmed text is empty or unchanged.
- The caret goes to the **end** (not select-all like the single-line renames): editing a comment is usually a tweak.
- **Esc must `stopPropagation()`**, otherwise it also closes the work-item `Dialog` around it.
- The parent keeps one `editingCommentId`, so opening Edit on another row discards the first. Changing page or tab cancels it too.
- Save is optimistic: the row leaves edit mode immediately.

**Delete confirm: the destructive `Dialog` shape**, as in the Admin List pattern (`showCloseButton={false}`, title asks the question), with one tweak: a comment has no name, so the description quotes an **80-character, whitespace-flattened excerpt** in `font-medium text-foreground` in place of the row name.
- Title: "Delete this comment?". Buttons: **Cancel** / **Delete**.
- The dialog closes **before** the optimistic removal, so it never shows a pending state.

**Keyboard shortcut.** Ctrl/⌘+Enter submits in both composer and editor; plain Enter starts a new paragraph or list item. Ctrl/⌘+B / I / K format the selection like the toolbar. The label and the detector (`SUBMIT_SHORTCUT_LABEL`, `isSubmitShortcut`) live together in `src/shared/constants/platform.ts`, so what's shown and what's handled can't drift. Reuse both for any multiline field with a submit shortcut.

---

## Board Swimlanes — Group by, Collapsible Lanes, Flow Strip

Pattern for re-slicing the project board by a work-item field without leaving the board: `BoardGroupByControl.tsx` + `BoardSwimlanes.tsx` in `src/features/projects/components/`, wired in `ProjectBoardPage.tsx`. Reach for it whenever a column board needs a second axis (people, type, initiative, area).

**Control in the tab row, never an extra row.** The tab wrapper becomes `flex items-end justify-between`; `RouteTabs` stays left and the control sits right, rendered **only on the tab it affects** (Board). Its wrapper is `-mt-1 mb-1`: net-zero vertical margin, so it floats up level with the tab labels without making the row taller than on the other tabs (otherwise the tab bar jumps 2–4px when switching tabs).
- `Select` with `SelectTrigger size="sm"` (h-7) + `className="text-xs"`, `SelectContent align="end"` (the trigger hugs the right edge).
- The label lives **inside** the trigger via the `SelectValue` render function: `Group by` in `text-muted-foreground` + the option label in `font-medium text-foreground`. One element, no separate `<Label>`.
- Values are ids (`assignee`, `milestone`…), so the render function is mandatory (same rule as `AssigneeSelect`).
- A `Button variant="secondary" size="icon-xs"` to its left toggles all lanes: `ChevronsDownUp` + tooltip "Collapse all" while any lane is open, otherwise `ChevronsUpDown` + "Expand all". Rendered only while grouped.

**State in the URL.** `?groupBy=` (absent = `None`, unknown value = `None`), written with `replace: true` and preserving other params (`?selected=`). Deep-linkable and refresh-safe, no history spam.

**`None` means untouched.** The ungrouped view is the original column board, byte for byte. Grouping is an alternate renderer, not a mode layered on the columns.

**Layout: headers once, lanes below.**
- Column header row: `sticky top-0 z-10 bg-background grid gap-3 pb-3`, one mini-card per flow state with the same grammar as `BoardColumn`'s header (3px color bar `h-0.75`, `text-[11px] font-semibold tracking-widest uppercase` name, count pill).
- Header row and every lane body share one template: `gridTemplateColumns: repeat(n, minmax(12rem, 1fr))` (inline style), inside a `min-w-fit` wrapper so narrow viewports scroll horizontally instead of squashing.
- **Sticky + horizontal scroll need the same scroller:** the board container switches from `overflow-y-auto` to `overflow-auto` while grouped. A separate inner `overflow-x-auto` breaks `sticky top-0`.
- **The scroller must have no top padding.** `sticky top-0` sticks below the scroll container's padding, so a `py-4` scroller leaves a 16px strip above the header where scrolled lanes show through. Grouped mode uses `pb-4` only on the scroller and puts `pt-4` on the opaque sticky header itself (the loading skeleton gets its own `pt-4`).
- Cells: `bg-sidebar rounded-lg p-2 flex flex-col gap-2 min-h-12`. **Empty cells are just empty** — no "No items" label; repeated across N lanes × M columns it becomes noise.

**Lane = Base UI `Accordion`** (`@base-ui/react/accordion`, `multiple`, controlled `value`) — gives `aria-expanded`/`aria-controls` and keyboard handling for free.
- Items separated by `border-t border-border/60` (borders-only depth).
- Trigger: `w-full h-10 my-1 px-2 flex items-center gap-2 rounded-md hover:bg-black/[0.04]`, focus ring `focus-visible:ring-3 focus-visible:ring-ring/50`. Order: `ChevronRight` (rotates 90° when open, `duration-150 ease-out`) → identity → name (`text-sm font-medium`) → count pill → flow strip (`ml-auto`, collapsed only).
- Panel height animates with `h-(--accordion-panel-height) overflow-hidden transition-[height] duration-150 ease-out data-starting-style:h-0 data-ending-style:h-0`.
- **Identity by field**, always in a `w-6 h-6` box so names line up: `UserAvatar` / `UnassignedAvatar`; type icon from `WORK_ITEM_TYPE_CONFIG` (`w-4 h-4`); milestone `w-2.5 h-2.5` dot in the milestone color; **nothing** for component (an icon would be decoration).
- The trailing "no value" bucket (`Unassigned`, `No milestone`, `No component`) renders its name `italic text-muted-foreground`; the empty milestone uses a dashed ring (`border border-dashed border-muted-foreground/50`), same idea as the Draft glow dot.
- Current user's lane goes first with a `text-xs text-muted-foreground` "(you)".
- Track **collapsed** keys, not open ones: lanes start open, and groups that appear later (an item gets reassigned) arrive expanded. Reset on every group-by change.

**Signature — the Flow strip.** A collapsed lane still tells you where its work sits:
```tsx
<span className="ml-auto flex h-1.5 w-32 shrink-0 gap-px overflow-hidden rounded-full bg-muted">
  {segments.map(({ col, count }) => (
    <span key={col.flowStateId} className="h-full" style={{ flexGrow: count, backgroundColor: resolveSwatchColor(col.color) }} />
  ))}
</span>
```
One segment per flow state **with items**, sized by `flexGrow: count`, painted with the same color as that column's 3px top bar — so the strip reads as a miniature of the board. Tooltip lists `{state} {count}` joined by ` · `. Hidden while the lane is open (the cards already show the distribution). Reuse it anywhere a collapsed group of work items needs a one-glance progress summary.

---

## Board Filters — Multi-select Popover in the Tab Row

Pattern for narrowing a board by several values of several fields: `BoardFilterBar.tsx` (`src/features/projects/components/`), wired in `ProjectBoardPage.tsx` left of `Group by`. The go-to shape for any "pick zero or more values of a field" filter; there is no multi-select in `ui/select`, so it's `ui/popover` + `ui/checkbox`.

**Placement: same tab row, same net-zero wrapper.** The trailing wrapper (`-mt-1 mb-1 shrink-0 flex items-center gap-3`) holds the filter bar, a `h-4 w-px bg-border` divider, then `BoardGroupByControl`. Filters narrow, group-by re-slices: the divider keeps the two jobs visually apart without a second row. Within the bar, controls are `gap-1.5`.

**Trigger: the `Group by` trigger's shape, hand-built on `PopoverTrigger`.**
```tsx
'flex h-7 items-center gap-1.5 rounded-[min(var(--radius-md),10px)] border border-input bg-transparent pl-2.5 pr-2 text-xs whitespace-nowrap',
'hover:bg-muted/60 aria-expanded:bg-muted/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
'disabled:cursor-not-allowed disabled:opacity-50',
isActive && 'border-foreground/20',
```
- Content follows the `Group by` grammar, label inside the trigger: nothing selected → `Type` in `text-muted-foreground`; one → `Type` + identity + value in `font-medium text-foreground` (`max-w-32 truncate`, italic for the empty value); several → `Type` + a count pill (`min-w-4 h-4 px-1 rounded-sm bg-primary/10 text-primary text-[10px] font-semibold tabular-nums`, the active-tab count-pill color).
- **Active = a slightly darker border**, nothing louder. No colored fill: a filter being on isn't a status, and three tinted triggers would shout over the board.
- `ChevronDown` `size-3.5 text-muted-foreground` trails, like `SelectTrigger`.
- `aria-label` names the field and the selected labels (`Type filter: Bug, Story`), since a bare count pill reads as just "2".
- Disabled when the field has no options (empty or loading board).

**Popover: a checklist that stays open.** `PopoverContent align="start" className="w-60 gap-0 p-1"`, list in a `role="group"` `max-h-72 overflow-y-auto` column.
- Row = a `<label>` (`flex h-8 items-center gap-2 rounded-md px-2 hover:bg-muted has-focus-visible:bg-muted`): `Checkbox` → identity → name (`min-w-0 flex-1 truncate`) → count (`text-xs tabular-nums`, `text-muted-foreground`, turning `text-foreground` when checked).
- Each toggle applies at once; the popover doesn't close, so several values are picked in one visit.
- Footer `Clear` (`Button variant="ghost" size="xs"`, right-aligned over a `border-t border-border/60`) only while that field has a selection.

**Signature: a filter value looks like the lane it would make.** Options reuse the swimlane identities one size down, in a `w-3.5 h-3.5` box: type icon in its type color, milestone `w-2 h-2` dot in the milestone color, a dashed ring for "No milestone", nothing for components. Empty-value options are `italic text-muted-foreground`, like the trailing lane. The count beside each value is the board's own distribution, so the menu doubles as a summary of what's on the board.

**Global clear and the empty result.**
- `Clear filters`: `Button variant="ghost" size="xs"` with an `X`, `text-muted-foreground`, after the three triggers; rendered only while something is selected (ghost is fine: it sits inside an obvious control cluster).
- No matches: a notice above the (still visible, empty) columns, not an `EmptyState` that replaces them: the columns keep telling you the board is there.
```tsx
<div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-2.5">
  <span className="flex items-center gap-2 text-sm text-muted-foreground"><FunnelX className="w-4 h-4" />No work items match the current filters</span>
  <Button variant="outline" size="xs">Clear filters</Button>
</div>
```
Dashed border = "nothing here", the same language as the column's "No items" box. In grouped mode it gets `mt-4 mb-0`, since that scroller has no top padding (see Board Swimlanes).

**Counts follow the filter.** Column and lane counts read the filtered columns; the page subtitle says `X of Y items` while filtered, so the hidden total is never lost.