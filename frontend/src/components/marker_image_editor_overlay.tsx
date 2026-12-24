// The expandable image editor: marker.js (`@markerjs/markerjs-ui`, loaded on first use) over the
// composer, with our own `[cancel]` and `done ⏎` bar. Done renders the markup onto the image (`@markerjs/markerjs3`
// Renderer, at most 2048 px on the long edge) and hands back the new blob; no markup hands back null (the original
// stays). marker.js injects its own styles, which is why the CSP keeps style-src 'unsafe-inline' (site/configuration.blood).
import type { AnnotationEditor, AnnotationEditorRenderEventData } from "@markerjs/markerjs-ui"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/buttons"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useWorkspaceLayout } from "@/hooks/use_workspace_layout"
import { SurfaceFullscreenButton } from "@/components/surface_fullscreen_button"
import { dialogOverlayClassName } from "@/lib/shared_class_names"
import { editorMaximumEdgePixels, type MarkerRenderSettings, type PendingUpload } from "@/lib/media_upload_types"

type MarkerUserInterfaceModule = typeof import("@markerjs/markerjs-ui")

let markerUserInterfaceModulePromise: Promise<MarkerUserInterfaceModule> | null = null

function loadMarkerUserInterfaceModule(): Promise<MarkerUserInterfaceModule> {
  markerUserInterfaceModulePromise ??= import("@markerjs/markerjs-ui").catch((loadError: unknown) => {
    markerUserInterfaceModulePromise = null
    throw loadError
  })
  return markerUserInterfaceModulePromise
}

// Hides the editor's own OK, Close and Notes buttons (our bar has Done and Cancel) and gives its controls 44 px on
// phones. The styles go into the editor's shadow root.
function adjustMarkerEditorShadowRoot(annotationEditor: AnnotationEditor): void {
  const editorShadowRoot = annotationEditor.shadowRoot
  const editorSaveButton = editorShadowRoot?.querySelector<HTMLElement>('[aria-label="OK"]')
  const editorCloseButton = editorShadowRoot?.querySelector<HTMLElement>('[aria-label="Close"]')
  if (editorSaveButton) {
    editorSaveButton.setAttribute("aria-label", "Done editing")
    editorSaveButton.title = "Done editing"
  }
  if (editorCloseButton) {
    editorCloseButton.setAttribute("aria-label", "Cancel editing")
    editorCloseButton.title = "Cancel editing"
  }
  const injectedStyles = document.createElement("style")
  injectedStyles.textContent = `
    [aria-label="Done editing"], [aria-label="Cancel editing"], [aria-label="Notes"] { display: none !important; }
    @media (max-width: 699px) {
      #toolbarContainer > div, #toolboxContainer > div { min-height: 52px; padding: 4px 6px !important; }
      .btn, [role="button"] { min-width: 44px !important; min-height: 44px !important; }
      .btn svg, [role="button"] svg { width: 23px; height: 23px; }
      #markerAreaContainer { touch-action: none; }
    }
  `
  editorShadowRoot?.append(injectedStyles)
}

// The renderer hands back a base64 data URL. Decoded here rather than with fetch(): the CSP's connect-src has no
// `data:`, so fetching it is refused.
function convertDataUrlToBlob(dataUrl: string): Blob {
  const [dataUrlHeader, base64Payload] = dataUrl.split(",", 2)
  const contentType = /^data:([^;,]+)/.exec(dataUrlHeader)?.[1] ?? "image/png"
  const binaryText = atob(base64Payload)
  const payloadBytes = new Uint8Array(binaryText.length)
  for (let byteIndex = 0; byteIndex < binaryText.length; byteIndex++)
    payloadBytes[byteIndex] = binaryText.charCodeAt(byteIndex)
  return new Blob([payloadBytes], { type: contentType })
}

export function MarkerImageEditorOverlay({
  pendingUpload,
  onCancelEditing,
  onFinishEditing,
  onEditorUnavailable,
}: {
  pendingUpload: PendingUpload
  onCancelEditing(): void
  onFinishEditing(renderedBlob: Blob | null): void
  onEditorUnavailable(): void
}) {
  const markerHostElement = useRef<HTMLDivElement>(null)
  const markerEditor = useRef<AnnotationEditor | null>(null)
  const { isFullscreen, setIsFullscreen, toggleFullscreen } = useWorkspaceLayout()
  const [isRendering, setIsRendering] = useState(false)
  const isRenderingReference = useRef(false)
  // The callbacks change per render; the editor's listeners read the latest.
  const latestCallbacks = useRef({ onCancelEditing, onFinishEditing, onEditorUnavailable })
  useEffect(() => {
    latestCallbacks.current = { onCancelEditing, onFinishEditing, onEditorUnavailable }
  })

  useEffect(() => {
    let editorWasRemoved = false
    async function openMarkerEditor() {
      try {
        const { AnnotationEditor: AnnotationEditorElement } = await loadMarkerUserInterfaceModule()
        const targetImage = new Image()
        targetImage.src = pendingUpload.previewUrl
        await targetImage.decode()
        if (editorWasRemoved || !markerHostElement.current) return
        const renderScale = Math.min(
          1,
          editorMaximumEdgePixels / Math.max(targetImage.naturalWidth, targetImage.naturalHeight),
        )
        const renderSettings: MarkerRenderSettings = {
          width: Math.max(1, Math.round(targetImage.naturalWidth * renderScale)),
          height: Math.max(1, Math.round(targetImage.naturalHeight * renderScale)),
          imageType: pendingUpload.contentType === "image/jpeg" ? "image/jpeg" : "image/png",
          imageQuality: 0.92,
        }
        const annotationEditor = new AnnotationEditorElement()
        annotationEditor.targetImage = targetImage
        // The page is always dark (index.css).
        annotationEditor.theme = "dark"
        annotationEditor.settings.autoZoomIn = true
        annotationEditor.settings.autoZoomOut = true
        annotationEditor.settings.renderOnSave = false
        annotationEditor.addEventListener("editorclose", () => latestCallbacks.current.onCancelEditing())
        annotationEditor.addEventListener("editorsave", (saveEvent) => {
          void renderMarkupOntoImage(saveEvent as CustomEvent<AnnotationEditorRenderEventData>, {
            targetImage,
            renderSettings,
          })
        })
        markerHostElement.current.replaceChildren(annotationEditor)
        markerEditor.current = annotationEditor
        requestAnimationFrame(() => adjustMarkerEditorShadowRoot(annotationEditor))
      } catch (editorLoadError) {
        console.warn("paste: marker.js unavailable", editorLoadError)
        if (!editorWasRemoved) latestCallbacks.current.onEditorUnavailable()
      }
    }
    async function renderMarkupOntoImage(
      saveEvent: CustomEvent<AnnotationEditorRenderEventData>,
      { targetImage, renderSettings }: { targetImage: HTMLImageElement; renderSettings: MarkerRenderSettings },
    ) {
      if (isRenderingReference.current) return
      isRenderingReference.current = true
      setIsRendering(true)
      try {
        const placedMarkers = saveEvent.detail.state?.markers || []
        if (!placedMarkers.length) {
          latestCallbacks.current.onFinishEditing(null)
          return
        }
        const { Renderer } = await import("@markerjs/markerjs3")
        const markupRenderer = new Renderer()
        markupRenderer.targetImage = targetImage
        markupRenderer.naturalSize = false
        Object.assign(markupRenderer, renderSettings)
        const renderedDataUrl = await markupRenderer.rasterize(saveEvent.detail.state)
        if (!renderedDataUrl) throw new Error("Marker.js did not render the edited image")
        const renderedBlob = convertDataUrlToBlob(renderedDataUrl)
        latestCallbacks.current.onFinishEditing(renderedBlob)
      } catch (renderError) {
        console.warn("paste: could not render markup", renderError)
        toast.error("Could not render the markup.")
      } finally {
        isRenderingReference.current = false
        setIsRendering(false)
      }
    }
    void openMarkerEditor()
    return () => {
      editorWasRemoved = true
      markerEditor.current = null
    }
  }, [pendingUpload.previewUrl, pendingUpload.contentType])

  // Done forwards to the editor's own (hidden) OK button, which fires "editorsave" with the markup.
  function pressEditorDone() {
    markerEditor.current?.shadowRoot
      ?.querySelector<HTMLElement>('[aria-label="Done editing"], [aria-label="OK"]')
      ?.click()
  }

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isRendering) onCancelEditing()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={dialogOverlayClassName} />
        <DialogPrimitive.Content
          id="image_editor"
          aria-describedby={undefined}
          data-fullscreen={isFullscreen}
          onEscapeKeyDown={(event) => {
            if (isFullscreen) {
              event.preventDefault()
              setIsFullscreen(false)
            }
          }}
          aria-label="Image editor"
          className="media-surface z-50 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] outline-none"
        >
          <div className="flex min-h-16 items-center gap-3 border-b border-border px-4">
            <Button id="cancel_editor_button" onClick={onCancelEditing}>
              Cancel
            </Button>
            <DialogPrimitive.Title className="flex-1 text-sm font-medium">Edit image</DialogPrimitive.Title>
            <SurfaceFullscreenButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            <Button id="done_editor_button" variant="primary" disabled={isRendering} onClick={pressEditorDone}>
              {isRendering ? "Rendering…" : "Done"}
            </Button>
          </div>
          <div ref={markerHostElement} id="marker_editor_host" className="min-h-0 flex-1 [&>*]:block [&>*]:size-full" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
