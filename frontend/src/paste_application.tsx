// The whole site: the navigation every toolbar reads, 7331.org's stars behind every page, the uploads dialog, and the
// page for the current path. Write (text or an image) at /; a 32-character id is an image that burns, any other a paste.
import { lazy, Suspense, useCallback, useMemo, useState } from "react"

import { ResolvedPasteRoute } from "@/components/resolved_paste_route"
import { SiteNavigationContext } from "@/components/site_navigation"
import { StarFieldBackground } from "@/components/star_field_background"
import { useBrowserBackClosesLayer } from "@/hooks/use_browser_back_closes_layer"
import { useBrowserPathNavigation } from "@/hooks/use_browser_path_navigation"
import { WorkspaceLayoutContext, useWorkspaceLayoutState } from "@/hooks/use_workspace_layout"
import { closeBrowserHistoryLayer, pushBrowserHistoryLayer } from "@/lib/browser_history_layers"
import { BurningImageScreen } from "@/screens/burning_image_screen"
import { HomeScreen } from "@/screens/home_screen"

// The dialog loads on first use (https://react.dev/reference/react/lazy).
const UploadsDialog = lazy(async () => ({ default: (await import("@/components/uploads_dialog")).UploadsDialog }))

export function PasteApplication() {
  const workspaceLayout = useWorkspaceLayoutState()
  const [currentPath, navigateToPath] = useBrowserPathNavigation()
  const [uploadsDialogIsOpen, setUploadsDialogIsOpen] = useState(false)
  const [uploadsDialogOpeningElement, setUploadsDialogOpeningElement] = useState<Element | null>(null)

  const openUploadsDialog = useCallback(() => {
    setUploadsDialogOpeningElement(document.activeElement)
    pushBrowserHistoryLayer("uploadsDialog")
    setUploadsDialogIsOpen(true)
  }, [])
  const hideUploadsDialog = useCallback(() => setUploadsDialogIsOpen(false), [])
  useBrowserBackClosesLayer("uploadsDialog", { layerIsOpen: uploadsDialogIsOpen, hideLayer: hideUploadsDialog })

  const siteNavigation = useMemo(
    () => ({ currentPath, navigateToPath, openUploadsDialog }),
    [currentPath, navigateToPath, openUploadsDialog],
  )

  return (
    <WorkspaceLayoutContext value={workspaceLayout}>
      <SiteNavigationContext value={siteNavigation}>
        {!workspaceLayout.isFullscreen ? <StarFieldBackground /> : null}
        {currentPath === "/" ? (
          <HomeScreen />
        ) : /^\/[0-9a-f]{32}$/.test(currentPath) ? (
          <BurningImageScreen key={currentPath} mediaId={currentPath.slice(1)} />
        ) : (
          <ResolvedPasteRoute />
        )}
        <Suspense fallback={null}>
          {uploadsDialogIsOpen ? (
            <UploadsDialog
              openingElement={uploadsDialogOpeningElement}
              onCloseDialog={() => closeBrowserHistoryLayer("uploadsDialog", { hideLayer: hideUploadsDialog })}
            />
          ) : null}
        </Suspense>
      </SiteNavigationContext>
    </WorkspaceLayoutContext>
  )
}
