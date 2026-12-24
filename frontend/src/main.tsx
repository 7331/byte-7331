// The one page the server answers for every address that isn't the API, an image or raw text (site/service.blood).
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { ApplicationErrorBoundary } from "@/components/application_error_boundary"
import { ApplicationToaster } from "@/components/application_toaster"
import { DeletionConfirmationProvider } from "@/components/deletion_confirmation_provider"
import { PasteApplication } from "@/paste_application"
import "./index.css"

// A deploy replaces the hashed chunks; a tab opened before it fails to load the next one. Reloading fetches the new
// index.html (served no-store) and its chunks (https://vite.dev/guide/build#load-error-handling). Once per ten
// seconds at most: a chunk that is broken for good lets the error through to ApplicationErrorBoundary's Reload.
const preloadReloadStorageKey = "paste.preload_reload_at"
window.addEventListener("vite:preloadError", (preloadErrorEvent) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(preloadReloadStorageKey)) < 10_000) return
    sessionStorage.setItem(preloadReloadStorageKey, String(Date.now()))
  } catch {
    return // Without sessionStorage a reload could loop; the boundary's Reload stays.
  }
  preloadErrorEvent.preventDefault()
  location.reload()
})

// The service worker only receives files shared to the installed app (public/service-worker.js); it caches nothing.
if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/service-worker.js").catch((registrationError: unknown) => {
    console.warn("paste: service worker unavailable", registrationError)
  })
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ApplicationErrorBoundary>
      <DeletionConfirmationProvider>
        <PasteApplication />
        <ApplicationToaster />
      </DeletionConfirmationProvider>
    </ApplicationErrorBoundary>
  </StrictMode>,
)
