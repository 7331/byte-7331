import type { ReactNode } from "react"

// A real link (middle-click and copy work) that navigates in place on a plain click.
export function PasteNavigationLink({
  to,
  navigateToPath,
  children,
  className = "",
  ariaCurrent,
  ariaLabel,
}: {
  to: string
  navigateToPath: (path: string) => void
  children: ReactNode
  className?: string
  ariaCurrent?: "page"
  ariaLabel?: string
}) {
  return (
    <a
      href={to}
      className={className}
      aria-current={ariaCurrent}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
          event.preventDefault()
          navigateToPath(to)
        }
      }}
    >
      {children}
    </a>
  )
}
