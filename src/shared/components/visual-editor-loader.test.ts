import { afterEach, describe, expect, it, vi } from 'vitest'
import { getLoadedVisualEditor, loadVisualEditor, preloadVisualEditor } from './visual-editor-loader'

function setConnection(connection: { saveData?: boolean; effectiveType?: string } | undefined) {
  Object.defineProperty(navigator, 'connection', { value: connection, configurable: true })
}

afterEach(() => setConnection(undefined))

describe('preloadVisualEditor', () => {
  it('waits until the browser is idle, and can be cancelled before that', () => {
    const requestIdle = vi.fn(() => 7)
    const cancelIdle = vi.fn()
    vi.stubGlobal('requestIdleCallback', requestIdle)
    vi.stubGlobal('cancelIdleCallback', cancelIdle)

    const cancel = preloadVisualEditor()
    expect(requestIdle).toHaveBeenCalledOnce()

    cancel()
    expect(cancelIdle).toHaveBeenCalledWith(7)
  })

  it.each([
    ['the user saves data', { saveData: true }],
    ['the connection is 2G', { effectiveType: 'slow-2g' }],
  ])('skips it when %s', (_, connection) => {
    const requestIdle = vi.fn(() => 1)
    vi.stubGlobal('requestIdleCallback', requestIdle)
    setConnection(connection)

    preloadVisualEditor()

    expect(requestIdle).not.toHaveBeenCalled()
  })
})

describe('loadVisualEditor', () => {
  it('fetches the editor once and keeps it for the next editors', async () => {
    expect(getLoadedVisualEditor()).toBeUndefined()

    const editor = await loadVisualEditor()

    expect(await loadVisualEditor()).toBe(editor)
    expect(getLoadedVisualEditor()).toBe(editor)
  })
})
