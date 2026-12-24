// Whether a CSS media query matches now, kept current (the toaster's position on a phone, the drop zone's hint on a
// touch screen).
import { useCallback, useSyncExternalStore } from "react"

export function useMediaQuery(mediaQueryText: string): boolean {
  const subscribeToMediaQuery = useCallback(
    (onMediaQueryChange: () => void) => {
      const mediaQueryList = window.matchMedia(mediaQueryText)
      mediaQueryList.addEventListener("change", onMediaQueryChange)
      return () => mediaQueryList.removeEventListener("change", onMediaQueryChange)
    },
    [mediaQueryText],
  )
  return useSyncExternalStore(subscribeToMediaQuery, () => window.matchMedia(mediaQueryText).matches)
}
