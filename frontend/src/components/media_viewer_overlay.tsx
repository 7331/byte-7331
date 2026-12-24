// Expandable viewer for this device's uploads: swipe, arrow keys or the filmstrip to move; Copy
// link, Share, Download and Delete under the image. A Radix Dialog for focus and Escape; the caller
// closes it through history (Back closes it too), and focus goes back to the thumbnail that opened it.
import { Dialog as DialogPrimitive } from "radix-ui"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { ChevronLeft, ChevronRight, Copy, Download, Share2, Trash2, X } from "lucide-react"

import { Button } from "@/components/buttons"
import { useWorkspaceLayout } from "@/hooks/use_workspace_layout"
import { SurfaceFullscreenButton } from "@/components/surface_fullscreen_button"
import { dialogOverlayClassName } from "@/lib/shared_class_names"
import { canOpenShareSheet, shareLinkWithShareSheet, tryCopyTextToClipboard } from "@/lib/clipboard_and_sharing"
import { returnFocusToElement } from "@/lib/focus_return"
import { vibrateBriefly } from "@/lib/haptic_feedback"
import { cn } from "@/lib/utils"

export interface MediaViewerEntry {
  entryKey: string
  title: string
  subtitle: string
  // What the stage shows: the full object, or the local thumbnail once a link has expired.
  displayUrl: string
  thumbnailUrl: string
  linkUrl: string
  isExpired: boolean
  // Asks, deletes, and resolves true once the object is gone.
  deleteEntry(): Promise<boolean>
}

const swipeThresholdPixels = 50

export function MediaViewerOverlay({
  viewerEntries,
  currentEntryIndex,
  openingElement,
  onCurrentEntryIndexChange,
  onCloseViewer,
}: {
  viewerEntries: MediaViewerEntry[]
  currentEntryIndex: number
  openingElement: Element | null
  onCurrentEntryIndexChange(nextEntryIndex: number): void
  onCloseViewer(): void
}) {
  const currentEntry = viewerEntries[currentEntryIndex]
  const touchStart = useRef<{ horizontal: number; vertical: number; isSingleFinger: boolean }>({
    horizontal: 0,
    vertical: 0,
    isSingleFinger: false,
  })
  const filmstripElement = useRef<HTMLDivElement>(null)
  const { isFullscreen, setIsFullscreen, toggleFullscreen } = useWorkspaceLayout()
  const [isDeleting, setIsDeleting] = useState(false)

  function showEntryAt(nextEntryIndex: number) {
    onCurrentEntryIndexChange(Math.max(0, Math.min(viewerEntries.length - 1, nextEntryIndex)))
  }

  useEffect(() => {
    filmstripElement.current
      ?.querySelector<HTMLElement>('[aria-current="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" })
  }, [currentEntryIndex])

  if (!currentEntry) return null

  async function copyCurrentLink() {
    const linkWasCopied = await tryCopyTextToClipboard(currentEntry.linkUrl)
    if (linkWasCopied) {
      vibrateBriefly()
      toast("Link copied.")
    } else toast.error("Could not copy the link.")
  }

  async function shareCurrentLink() {
    if ((await shareLinkWithShareSheet(currentEntry.linkUrl)) === "failed") toast.error("Could not open sharing.")
  }

  function downloadCurrentEntry() {
    const downloadLink = document.createElement("a")
    downloadLink.href = currentEntry.linkUrl
    downloadLink.download = currentEntry.title
    document.body.append(downloadLink)
    downloadLink.click()
    downloadLink.remove()
  }

  async function deleteCurrentEntry() {
    setIsDeleting(true)
    try {
      await currentEntry.deleteEntry()
    } finally {
      setIsDeleting(false)
    }
  }

  const hasSeveralEntries = viewerEntries.length > 1

  return (
    <DialogPrimitive.Root open onOpenChange={(nextIsOpen) => (nextIsOpen ? undefined : onCloseViewer())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={dialogOverlayClassName} />
        <DialogPrimitive.Content
          data-testid="media_viewer"
          aria-describedby="media_viewer_subtitle"
          onCloseAutoFocus={(closeEvent) => {
            if (returnFocusToElement(openingElement)) closeEvent.preventDefault()
          }}
          onKeyDown={(keyEvent) => {
            if (keyEvent.key === "ArrowLeft") showEntryAt(currentEntryIndex - 1)
            else if (keyEvent.key === "ArrowRight") showEntryAt(currentEntryIndex + 1)
          }}
          data-fullscreen={isFullscreen}
          onEscapeKeyDown={(event) => {
            if (isFullscreen) {
              event.preventDefault()
              setIsFullscreen(false)
            }
          }}
          className="media-surface z-50 flex flex-col overflow-hidden pb-[max(env(safe-area-inset-bottom),0.75rem)] outline-none"
        >
          <header className="flex min-h-16 items-center gap-3 border-b border-border px-4">
            <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
              <DialogPrimitive.Title id="media_viewer_title" className="truncate text-[16px] font-medium text-white">
                {currentEntry.title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description id="media_viewer_subtitle" className="truncate text-[12.5px] text-dim">
                {currentEntry.subtitle}
                {hasSeveralEntries ? ` · ${currentEntryIndex + 1} of ${viewerEntries.length}` : ""}
              </DialogPrimitive.Description>
            </div>
            <SurfaceFullscreenButton isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
            <DialogPrimitive.Close asChild>
              <Button id="close_viewer_button" icon={X}>
                Close
              </Button>
            </DialogPrimitive.Close>
          </header>

          <div
            id="media_viewer_stage"
            className="relative flex min-h-0 flex-1 items-center justify-center p-3 sm:p-6"
            onTouchStart={(touchEvent) => {
              touchStart.current = {
                horizontal: touchEvent.touches[0].clientX,
                vertical: touchEvent.touches[0].clientY,
                isSingleFinger: touchEvent.touches.length === 1,
              }
            }}
            onTouchEnd={(touchEvent) => {
              if (!touchStart.current.isSingleFinger) return
              const endingTouch = touchEvent.changedTouches[0]
              const horizontalDistance = endingTouch.clientX - touchStart.current.horizontal
              const verticalDistance = endingTouch.clientY - touchStart.current.vertical
              if (
                Math.abs(horizontalDistance) < swipeThresholdPixels ||
                Math.abs(horizontalDistance) < Math.abs(verticalDistance)
              )
                return
              showEntryAt(currentEntryIndex + (horizontalDistance < 0 ? 1 : -1))
            }}
          >
            <img
              key={currentEntry.entryKey}
              id="media_viewer_image"
              src={currentEntry.displayUrl}
              alt={currentEntry.title}
              className={cn(
                "max-h-full max-w-full rounded-md object-contain",
                currentEntry.isExpired && "opacity-40 grayscale",
              )}
            />
          </div>

          {hasSeveralEntries ? (
            <div
              ref={filmstripElement}
              id="media_viewer_filmstrip"
              className="mx-auto flex max-w-full gap-1.5 overflow-x-auto px-3 pb-3 [scrollbar-width:none]"
            >
              {viewerEntries.map((viewerEntry, entryIndex) => (
                <button
                  key={viewerEntry.entryKey}
                  type="button"
                  aria-label={viewerEntry.title}
                  aria-current={entryIndex === currentEntryIndex}
                  onClick={() => showEntryAt(entryIndex)}
                  className={cn(
                    "size-11 shrink-0 overflow-hidden rounded-[3px] border opacity-50 transition-opacity",
                    entryIndex === currentEntryIndex ? "border-accent opacity-100" : "border-well-border",
                  )}
                >
                  {viewerEntry.thumbnailUrl ? (
                    <img
                      src={viewerEntry.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          <nav aria-label="Image actions" className="flex flex-wrap items-center justify-center gap-2 px-3">
            {hasSeveralEntries ? (
              <Button
                aria-label="Previous"
                icon={ChevronLeft}
                className="w-8 px-0"
                disabled={currentEntryIndex === 0}
                onClick={() => showEntryAt(currentEntryIndex - 1)}
              />
            ) : null}
            {!currentEntry.isExpired ? (
              <Button data-viewer-action="copy" variant="primary" icon={Copy} onClick={() => void copyCurrentLink()}>
                Copy link
              </Button>
            ) : null}
            {!currentEntry.isExpired && canOpenShareSheet() ? (
              <Button data-viewer-action="share" icon={Share2} onClick={() => void shareCurrentLink()}>
                Share
              </Button>
            ) : null}
            {!currentEntry.isExpired ? (
              <Button data-viewer-action="download" icon={Download} onClick={downloadCurrentEntry}>
                Download
              </Button>
            ) : null}
            <Button
              data-viewer-action="delete"
              variant="danger"
              icon={Trash2}
              disabled={isDeleting}
              onClick={() => void deleteCurrentEntry()}
            >
              {currentEntry.isExpired ? "Forget" : "Delete"}
            </Button>
            {hasSeveralEntries ? (
              <Button
                aria-label="Next"
                icon={ChevronRight}
                className="w-8 px-0"
                disabled={currentEntryIndex === viewerEntries.length - 1}
                onClick={() => showEntryAt(currentEntryIndex + 1)}
              />
            ) : null}
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
