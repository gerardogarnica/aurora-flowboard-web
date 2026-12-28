import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DatePicker } from './DatePicker'

function yearOptions() {
  const select = screen.getByRole('combobox', { name: /year/i })
  return within(select).getAllByRole('option').map((option) => Number(option.textContent))
}

describe('DatePicker', () => {
  beforeEach(() => {
    // Only the date is faked: Base UI's popover needs its real timers.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 28, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('goes from December to next January and picks a day there', () => {
    const onChange = vi.fn()
    render(<DatePicker value="" onChange={onChange} minDate={new Date(2026, 11, 28)} defaultOpen />)

    fireEvent.click(screen.getByRole('button', { name: /next month/i }))
    fireEvent.click(screen.getByRole('button', { name: /January 15th, 2027/ }))

    expect(onChange).toHaveBeenCalledWith('2027-01-15')
  })

  it('offers from five years back to ten years ahead', () => {
    render(<DatePicker value="" onChange={vi.fn()} defaultOpen />)
    expect(yearOptions()[0]).toBe(2021)
    expect(yearOptions().at(-1)).toBe(2036)
  })

  it('keeps a value or a minimum older than five years reachable', () => {
    const { unmount } = render(<DatePicker value="2018-05-10" onChange={vi.fn()} defaultOpen />)
    expect(yearOptions()[0]).toBe(2018)
    unmount()

    render(<DatePicker value="" onChange={vi.fn()} minDate={new Date(2018, 4, 10)} defaultOpen />)
    expect(yearOptions()[0]).toBe(2018)
  })

  it('keeps a value or a minimum beyond those ten years reachable', () => {
    const { unmount } = render(<DatePicker value="2040-05-10" onChange={vi.fn()} defaultOpen />)
    expect(yearOptions()).toContain(2040)
    unmount()

    render(<DatePicker value="" onChange={vi.fn()} minDate={new Date(2040, 11, 31)} defaultOpen />)
    expect(yearOptions()).toContain(2041)
  })
})
