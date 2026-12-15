import { cn } from '@/lib/utils'

/**
 * The app's mark: the logo's two flow arrows on a brand-orange tile. It's the favicon's drawing
 * (`public/favicon.svg`), in the theme's tokens instead of fixed colors: change both together.
 * Square, sized through `className` (`size-8` by default).
 */
export function FlowboardLogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={cn('size-8 shrink-0', className)}>
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <g className="fill-primary-foreground stroke-primary-foreground">
        <path d="M7.5 25V19.5A9 9 0 0 1 16.5 10.5H18.5" fill="none" strokeWidth="3.2" />
        <path d="M17.5 6.6L24.5 10.5L17.5 14.4Z" stroke="none" />
        <path d="M14.5 25V23A4.5 4.5 0 0 1 19 18.5H20" fill="none" strokeWidth="3.2" />
        <path d="M19 14.6L26 18.5L19 22.4Z" stroke="none" />
      </g>
    </svg>
  )
}
