// The window and the top bar every page sits in. Going fullscreen keeps what you were doing.
import { House, Images } from "lucide-react"
import { useEffect, type ReactNode } from "react"

import { Button, ButtonLink } from "@/components/buttons"
import { SurfaceFullscreenButton } from "@/components/surface_fullscreen_button"
import { useSiteNavigation } from "@/components/site_navigation"
import { cn } from "@/lib/utils"

import { useWorkspaceLayout } from "@/hooks/use_workspace_layout"

function SiteLinks() {
  const { openUploadsDialog } = useSiteNavigation()
  return (
    <Button id="uploads_button" variant="plain" icon={Images} labelHiddenOnPhones onClick={openUploadsDialog}>
      Uploads
    </Button>
  )
}

export function PageToolbar({
  title,
  subtitle,
  actions,
  primaryAction,
  inlineAction,
  showHomeButton = true,
}: {
  showHomeButton?: boolean
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  primaryAction?: ReactNode
  inlineAction?: ReactNode
}) {
  const { isFullscreen, toggleFullscreen } = useWorkspaceLayout()
  return (
    <header className="workspace-toolbar z-20 shrink-0 border-b border-border bg-card">
      <div className="flex min-h-16 flex-wrap items-center gap-x-1 gap-y-2 p-3 sm:gap-x-2">
        {showHomeButton ? (
          <ButtonLink to="/" variant="plain" icon={House} ariaLabel="New link" className="size-9 p-0" />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 pl-1">
          {typeof title === "string" ? <h1 className="truncate text-sm font-medium text-ink">{title}</h1> : title}
          {subtitle ? <span className="truncate text-xs text-dim">{subtitle}</span> : null}
        </div>
        <nav aria-label="Site" className="flex items-center gap-1">
          <SiteLinks />
        </nav>
        <SurfaceFullscreenButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
        {inlineAction}
        {actions || primaryAction ? (
          <div className="flex flex-wrap items-center gap-2 max-sm:basis-full max-sm:border-t max-sm:border-border max-sm:pt-3">
            {actions}
            {primaryAction ? <div className="ml-auto">{primaryAction}</div> : null}
          </div>
        ) : null}
      </div>
    </header>
  )
}

export function PageFrame({
  toolbar,
  fillsWindow = false,
  children,
}: {
  toolbar: ReactNode
  fillsWindow?: boolean
  children: ReactNode
}) {
  const { isFullscreen, setIsFullscreen } = useWorkspaceLayout()
  useEffect(() => {
    if (!isFullscreen) return
    function exitOnEscape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector('[role="dialog"], [role="menu"]')
      )
        setIsFullscreen(false)
    }
    document.addEventListener("keydown", exitOnEscape)
    return () => document.removeEventListener("keydown", exitOnEscape)
  }, [isFullscreen, setIsFullscreen])
  return (
    <div className="workspace-shell" data-fullscreen={isFullscreen}>
      <section className="workspace-panel" data-fills-window={fillsWindow}>
        {toolbar}
        <div className={cn("flex min-w-0 flex-1 flex-col", fillsWindow && "min-h-0 overflow-auto")}>{children}</div>
      </section>
    </div>
  )
}

export function PageContent({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <main
      className={cn("mx-auto w-full max-w-3xl px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8", className)}
    >
      {children}
    </main>
  )
}
