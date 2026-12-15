import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EnvironmentRibbon } from './EnvironmentRibbon'

// No VITE_APP_ENV in the tests: it resolves to development, like a local build.
describe('EnvironmentRibbon', () => {
  afterEach(() => {
    document.head.querySelectorAll('link[rel="icon"]').forEach((link) => link.remove())
    document.title = ''
  })

  it('marks the tab: title prefix and the favicon with the environment dot', () => {
    const svgIcon = Object.assign(document.createElement('link'), { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg?v=2' })
    const icoIcon = Object.assign(document.createElement('link'), { rel: 'icon', href: '/favicon.ico?v=2' })
    document.head.append(icoIcon, svgIcon)
    document.title = 'Aurora Flowboard'

    render(<EnvironmentRibbon />)

    expect(screen.getByRole('status')).toHaveTextContent('Entorno de desarrollo · Local')
    expect(document.title).toBe('[DEV] Aurora Flowboard')
    expect(svgIcon.getAttribute('href')).toBe('/favicon-development.svg?v=2')
    expect(icoIcon.getAttribute('href')).toBe('/favicon.ico?v=2')
  })
})
