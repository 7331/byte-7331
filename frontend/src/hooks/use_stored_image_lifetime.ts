// The lifetime the next image upload asks for, remembered on this device across visits.
import { useState } from "react"

import { defaultLifetimeSeconds, maximumLifetimeSeconds, minimumLifetimeSeconds } from "@/lib/media_upload_types"

const lifetimeStorageKey = "paste.media.lifetime"

function readStoredLifetimeSeconds(): number {
  try {
    const storedSeconds = Number(localStorage.getItem(lifetimeStorageKey))
    const storedIsAccepted =
      Number.isInteger(storedSeconds) &&
      storedSeconds >= minimumLifetimeSeconds &&
      storedSeconds <= maximumLifetimeSeconds
    return storedIsAccepted ? storedSeconds : defaultLifetimeSeconds
  } catch {
    return defaultLifetimeSeconds
  }
}

export function useStoredImageLifetime(): [number, (lifetimeSeconds: number) => void] {
  const [selectedLifetimeSeconds, setSelectedLifetimeSeconds] = useState(readStoredLifetimeSeconds)
  function selectLifetime(lifetimeSeconds: number) {
    setSelectedLifetimeSeconds(lifetimeSeconds)
    try {
      localStorage.setItem(lifetimeStorageKey, String(lifetimeSeconds))
    } catch {
      // The choice still holds for this tab.
    }
  }
  return [selectedLifetimeSeconds, selectLifetime]
}
