// Where the visitor is, how to move in place, and the way to this device's uploads: read by every
// top line, set once by PasteApplication.
import { createContext, use } from "react"

interface SiteNavigation {
  currentPath: string
  navigateToPath(path: string): void
  openUploadsDialog(): void
}

export const SiteNavigationContext = createContext<SiteNavigation>({
  currentPath: "/",
  navigateToPath: (path) => location.assign(path),
  openUploadsDialog: () => undefined,
})

export function useSiteNavigation(): SiteNavigation {
  return use(SiteNavigationContext)
}
