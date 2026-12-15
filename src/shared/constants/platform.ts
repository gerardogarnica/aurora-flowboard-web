/** What a shortcut check needs of a keyboard event, React's or the browser's. */
type ShortcutEvent = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>

/** True on macOS and iOS — for picking ⌘ vs Ctrl in shortcut labels. */
export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

/** Label for the Ctrl+Enter / ⌘+Enter submit shortcut, shown next to submit buttons. */
export const SUBMIT_SHORTCUT_LABEL = IS_MAC ? '⌘ ↵' : 'Ctrl ↵'

/** Ctrl+Enter / ⌘+Enter — plain Enter stays a newline. Keep in sync with `SUBMIT_SHORTCUT_LABEL`. */
export function isSubmitShortcut(e: ShortcutEvent): boolean {
  return e.key === 'Enter' && (e.metaKey || e.ctrlKey)
}

/** Label for a Ctrl/⌘ + letter shortcut, e.g. `Ctrl+B` or `⌘B`. Pair it with `isModShortcut`. */
export function modShortcutLabel(key: string): string {
  return IS_MAC ? `⌘${key.toUpperCase()}` : `Ctrl+${key.toUpperCase()}`
}

/** Ctrl/⌘ + `key` with no Shift or Alt, so Ctrl+Shift+I (dev tools) and the like stay free. */
export function isModShortcut(e: ShortcutEvent, key: string): boolean {
  return (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === key.toLowerCase()
}
