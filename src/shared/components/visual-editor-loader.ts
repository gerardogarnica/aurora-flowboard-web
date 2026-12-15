import type { ComponentType } from 'react'
import type { RichTextEditorProps } from './rich-text-editor.types'

type EditorComponent = ComponentType<RichTextEditorProps>

// Tiptap and ProseMirror weigh about as much as the rest of the app, so they're a chunk of their
// own, fetched once per page load and shared by every editor.
let loaded: EditorComponent | undefined
let loading: Promise<EditorComponent> | undefined

/** The visual editor if its code is already here, so it renders without a loading frame. */
export function getLoadedVisualEditor(): EditorComponent | undefined {
  return loaded
}

/** Fetches the visual editor. A failed fetch isn't kept: the next call tries again. */
export function loadVisualEditor(): Promise<EditorComponent> {
  loading ??= import('./VisualEditor').then(
    (module) => (loaded = module.VisualEditor),
    (error: unknown) => {
      loading = undefined
      throw error
    },
  )
  return loading
}

interface NetworkInformation {
  saveData?: boolean
  effectiveType?: string
}

/**
 * Fetches the visual editor while the browser has nothing else to do, so it's ready before anyone
 * starts writing. Skipped when the user asked to save data or the connection is 2G. Returns a
 * function that cancels it if it hasn't started.
 */
export function preloadVisualEditor(): () => void {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
  if (loading || connection?.saveData || connection?.effectiveType?.endsWith('2g')) return () => {}

  const preload = () => void loadVisualEditor().catch(() => {})
  // Safari has no requestIdleCallback.
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(preload, { timeout: 10_000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(preload, 2_000)
  return () => window.clearTimeout(id)
}
