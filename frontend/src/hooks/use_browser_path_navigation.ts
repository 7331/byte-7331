import { useCallback, useEffect, useState } from "react"

// The current path, and in-place navigation that keeps Back and Forward working. Going to the address already shown
// adds no history entry: a second click on the current page's link only scrolls to the top.
export function useBrowserPathNavigation(): [string, (path: string) => void] {
  const [currentPath, setCurrentPath] = useState(location.pathname)
  useEffect(() => {
    const updatePath = () => setCurrentPath(location.pathname)
    window.addEventListener("popstate", updatePath)
    return () => window.removeEventListener("popstate", updatePath)
  }, [])
  const navigateToPath = useCallback((path: string) => {
    const targetUrl = new URL(path, location.origin)
    const targetIsCurrentAddress =
      targetUrl.pathname === location.pathname &&
      targetUrl.search === location.search &&
      targetUrl.hash === location.hash
    if (!targetIsCurrentAddress) history.pushState({}, "", path)
    setCurrentPath(location.pathname)
    window.scrollTo(0, 0)
  }, [])
  return [currentPath, navigateToPath]
}
