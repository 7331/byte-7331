// Uploads: this device's images in a dialog over whatever page is open, and the full-screen viewer over that to
// copy, share, save or delete one. Both sit on their own history entry, so Back closes the top one.
import { X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/buttons"
import { useWorkspaceLayout } from "@/hooks/use_workspace_layout"
import { SurfaceFullscreenButton } from "@/components/surface_fullscreen_button"
import { DeviceUploadShelf } from "@/components/device_upload_shelf"
import type { MediaViewerEntry } from "@/components/media_viewer_overlay"
import { useBrowserBackClosesLayer } from "@/hooks/use_browser_back_closes_layer"
import { useCurrentTimeEverySecond } from "@/hooks/use_current_time_every_second"
import { useDeletionConfirmation } from "@/hooks/use_deletion_confirmation"
import { buildAbsoluteUrl, isExpiredShelfRecord, useUploadShelf } from "@/hooks/use_upload_shelf"
import { closeBrowserHistoryLayer, pushBrowserHistoryLayer } from "@/lib/browser_history_layers"
import { dialogOverlayClassName } from "@/lib/shared_class_names"
import { formatByteCount, formatRemainingTimeShort } from "@/lib/display_formatting"
import { returnFocusToElement } from "@/lib/focus_return"
import type { ShelfItem } from "@/lib/media_upload_types"
import { describePasteFailure } from "@/lib/paste_api"
import { deleteFromServer } from "@/lib/server_upload"
import { setFirstHistoryFailureReporter } from "@/lib/upload_history_database"

// The viewer loads on first use (https://react.dev/reference/react/lazy).
const MediaViewerOverlay = lazy(async () => ({
  default: (await import("@/components/media_viewer_overlay")).MediaViewerOverlay,
}))

setFirstHistoryFailureReporter(() => toast.error("This browser can't keep a list of uploads here."))

export function UploadsDialog({
  openingElement,
  onCloseDialog,
}: {
  openingElement: Element | null
  onCloseDialog(): void
}) {
  const { isFullscreen, setIsFullscreen, toggleFullscreen } = useWorkspaceLayout()
  const [openViewerEntryIndex, setOpenViewerEntryIndex] = useState<number | null>(null)
  const currentTime = useCurrentTimeEverySecond()
  const askForDeletionConfirmation = useDeletionConfirmation()
  const { shelfItems, removeShelfItem } = useUploadShelf()
  const [viewerOpeningElement, setViewerOpeningElement] = useState<Element | null>(null)

  // Confirms, deletes on the server, and forgets the item. Resolves true when gone.
  const deleteShelfItem = useCallback(
    async (shelfItem: ShelfItem): Promise<boolean> => {
      const shelfItemIsExpired = isExpiredShelfRecord(shelfItem, { currentTime: Date.now() })
      const deletionAccepted = await askForDeletionConfirmation(
        shelfItemIsExpired
          ? {
              title: "Forget this upload?",
              message: "Its link already expired; this only removes it from this device.",
              acceptLabel: "Forget",
            }
          : { title: "Delete this upload?", message: "Anyone with the link loses it right away." },
      )
      if (!deletionAccepted) return false
      try {
        if (!shelfItemIsExpired) await deleteFromServer(shelfItem.id, { editKey: shelfItem.editKey })
        removeShelfItem(shelfItem)
        toast(shelfItemIsExpired ? "Forgotten." : "Upload deleted.")
        return true
      } catch (deletionFailure) {
        toast.error(describePasteFailure(deletionFailure))
        return false
      }
    },
    [askForDeletionConfirmation, removeShelfItem],
  )

  // Rebuilt from the shelf on every tick, so countdowns and deletions show.
  const viewerEntries = useMemo((): MediaViewerEntry[] => {
    if (openViewerEntryIndex === null) return []
    return shelfItems.map((shelfItem) => {
      const shelfItemIsExpired = isExpiredShelfRecord(shelfItem, { currentTime })
      const subtitleParts = [
        shelfItemIsExpired ? "expired" : `${formatRemainingTimeShort(shelfItem.expiresAt, { currentTime })} left`,
      ]
      if (shelfItem.bytes) subtitleParts.push(formatByteCount(shelfItem.bytes))
      return {
        entryKey: shelfItem.id,
        title: shelfItem.label,
        subtitle: subtitleParts.join(" · "),
        // An expired link is gone, and opening one that burns would burn it: the local thumbnail stands in.
        displayUrl:
          shelfItemIsExpired || shelfItem.burnsAfterOpening ? shelfItem.previewUrl : buildAbsoluteUrl(shelfItem.url),
        thumbnailUrl: shelfItem.previewUrl,
        linkUrl: buildAbsoluteUrl(shelfItem.url),
        isExpired: shelfItemIsExpired,
        deleteEntry: () => deleteShelfItem(shelfItem),
      }
    })
  }, [openViewerEntryIndex, shelfItems, currentTime, deleteShelfItem])

  function showViewer(shelfItemIndex: number) {
    setViewerOpeningElement(document.activeElement)
    pushBrowserHistoryLayer("mediaViewer")
    setOpenViewerEntryIndex(shelfItemIndex)
  }
  const hideViewer = useCallback(() => setOpenViewerEntryIndex(null), [])
  const closeViewer = useCallback(
    () => closeBrowserHistoryLayer("mediaViewer", { hideLayer: hideViewer }),
    [hideViewer],
  )
  useBrowserBackClosesLayer("mediaViewer", { layerIsOpen: openViewerEntryIndex !== null, hideLayer: hideViewer })
  // The last entry deleted closes the viewer.
  useEffect(() => {
    if (openViewerEntryIndex !== null && viewerEntries.length === 0) closeViewer()
  }, [openViewerEntryIndex, viewerEntries.length, closeViewer])

  return (
    <DialogPrimitive.Root open onOpenChange={(nextIsOpen) => (nextIsOpen ? undefined : onCloseDialog())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={dialogOverlayClassName} />
        <DialogPrimitive.Content
          id="uploads_dialog"
          aria-describedby={undefined}
          className="media-surface z-50 flex flex-col gap-4 p-4 outline-none sm:p-6"
          data-fullscreen={isFullscreen}
          onEscapeKeyDown={(event) => {
            if (isFullscreen) {
              event.preventDefault()
              setIsFullscreen(false)
            }
          }}
          onCloseAutoFocus={(closeEvent) => {
            if (returnFocusToElement(openingElement)) closeEvent.preventDefault()
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <DialogPrimitive.Title className="flex-1 text-[16px] font-medium text-white">Uploads</DialogPrimitive.Title>
            <SurfaceFullscreenButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            <DialogPrimitive.Close asChild>
              <Button id="close_uploads_button" variant="plain" icon={X} aria-label="Close" className="w-8 px-0" />
            </DialogPrimitive.Close>
          </div>
          <div className="-mx-1 min-h-0 overflow-y-auto px-1 pb-1">
            {shelfItems.length ? (
              <DeviceUploadShelf shelfItems={shelfItems} currentTime={currentTime} onOpenShelfItem={showViewer} />
            ) : (
              <p id="uploads_empty_note" className="py-6 text-dim">
                Nothing yet. Paste or drop an image on the home page.
              </p>
            )}
          </div>
          <Suspense fallback={null}>
            {openViewerEntryIndex !== null && viewerEntries.length > 0 ? (
              <MediaViewerOverlay
                viewerEntries={viewerEntries}
                currentEntryIndex={Math.min(openViewerEntryIndex, viewerEntries.length - 1)}
                openingElement={viewerOpeningElement}
                onCurrentEntryIndexChange={setOpenViewerEntryIndex}
                onCloseViewer={closeViewer}
              />
            ) : null}
          </Suspense>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
