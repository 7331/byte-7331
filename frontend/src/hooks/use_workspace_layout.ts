import { createContext, useContext, useEffect, useMemo, useState } from "react"

const fullscreenPreferenceKey = "paste.fullscreen"

export const WorkspaceLayoutContext = createContext({
  isFullscreen: false,
  setIsFullscreen: (_value: boolean) => {},
  toggleFullscreen: () => {},
})

export function useWorkspaceLayout() {
  return useContext(WorkspaceLayoutContext)
}

export function useWorkspaceLayoutState() {
  const [isFullscreen, setIsFullscreen] = useState(() => {
    try {
      return localStorage.getItem(fullscreenPreferenceKey) === "true"
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(fullscreenPreferenceKey, String(isFullscreen))
    } catch {
      // The choice still holds for this tab.
    }
  }, [isFullscreen])

  return useMemo(
    () => ({
      isFullscreen,
      setIsFullscreen,
      toggleFullscreen: () => setIsFullscreen((previousValue) => !previousValue),
    }),
    [isFullscreen],
  )
}
