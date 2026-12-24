// Files that come to the home page from outside: pasted (ctrl+v a screenshot), dropped anywhere on the page, or shared
// to the installed app (the service worker hands them over after its redirect to `/?shared=1`). An image goes to the
// composer's image mode; a dropped text file becomes the text. Pasted text into the text stays plain typing, even
// when the clipboard also carries a picture of it (a spreadsheet's cells do).
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { pasteContentMaximumLength } from "@/lib/paste_api"

function isImageFile(offeredFile: File): boolean {
  return offeredFile.type.startsWith("image/")
}

function looksLikeTextFile(offeredFile: File): boolean {
  return (
    offeredFile.type.startsWith("text/") ||
    /^application\/(json|xml|javascript|x-sh|x-yaml|toml)/.test(offeredFile.type) ||
    offeredFile.type === ""
  )
}

export function useIncomingFiles({
  onImageFile,
  onTextFile,
}: {
  onImageFile(imageFile: File): void
  onTextFile(fileText: string): void
}): { dragCoverIsShown: boolean } {
  const [dragCoverIsShown, setDragCoverIsShown] = useState(false)
  const latestHandlers = useRef({ onImageFile, onTextFile })
  useEffect(() => {
    latestHandlers.current = { onImageFile, onTextFile }
  })

  useEffect(() => {
    let dragDepth = 0
    const draggedSomethingHoldsFiles = (dragEvent: DragEvent) =>
      dragEvent.dataTransfer?.types.includes("Files") ?? false

    function acceptOfferedFiles(offeredFiles: File[]) {
      if (!offeredFiles.length) return
      if (offeredFiles.length > 1) toast("One file at a time; took the first.")
      const offeredFile = offeredFiles[0]
      if (isImageFile(offeredFile)) {
        latestHandlers.current.onImageFile(offeredFile)
        return
      }
      if (looksLikeTextFile(offeredFile) && offeredFile.size <= pasteContentMaximumLength * 4) {
        void offeredFile.text().then(
          (fileText) => latestHandlers.current.onTextFile(fileText),
          () => toast.error("Could not read that file."),
        )
        return
      }
      toast.error("Drop an image (PNG, JPG, GIF or WebP) or a text file.")
    }

    function showDragCover(dragEvent: DragEvent) {
      if (!draggedSomethingHoldsFiles(dragEvent)) return
      dragEvent.preventDefault()
      dragDepth += 1
      setDragCoverIsShown(true)
    }
    function allowDrop(dragEvent: DragEvent) {
      if (draggedSomethingHoldsFiles(dragEvent)) dragEvent.preventDefault()
    }
    function hideDragCoverWhenLeft(dragEvent: DragEvent) {
      if (!draggedSomethingHoldsFiles(dragEvent)) return
      dragDepth = Math.max(0, dragDepth - 1)
      if (dragDepth === 0) setDragCoverIsShown(false)
    }
    function acceptDroppedFiles(dropEvent: DragEvent) {
      dragDepth = 0
      setDragCoverIsShown(false)
      const droppedFiles = [...(dropEvent.dataTransfer?.files ?? [])]
      if (!droppedFiles.length) return
      dropEvent.preventDefault()
      dropEvent.stopPropagation()
      acceptOfferedFiles(droppedFiles)
    }
    function acceptPastedFiles(pasteEvent: ClipboardEvent) {
      const pastedIntoTextField = Boolean(
        (pasteEvent.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable="true"]'),
      )
      if (pastedIntoTextField && pasteEvent.clipboardData?.getData("text/plain")) return
      const pastedImages = [...(pasteEvent.clipboardData?.items ?? [])]
        .filter((clipboardItem) => clipboardItem.kind === "file" && clipboardItem.type.startsWith("image/"))
        .map((clipboardItem) => clipboardItem.getAsFile())
        .filter((pastedFile): pastedFile is File => Boolean(pastedFile))
      if (!pastedImages.length) return
      pasteEvent.preventDefault()
      pasteEvent.stopPropagation()
      acceptOfferedFiles(pastedImages)
    }
    document.addEventListener("dragenter", showDragCover)
    document.addEventListener("dragover", allowDrop)
    document.addEventListener("dragleave", hideDragCoverWhenLeft)
    document.addEventListener("drop", acceptDroppedFiles, true)
    document.addEventListener("paste", acceptPastedFiles, true)
    return () => {
      document.removeEventListener("dragenter", showDragCover)
      document.removeEventListener("dragover", allowDrop)
      document.removeEventListener("dragleave", hideDragCoverWhenLeft)
      document.removeEventListener("drop", acceptDroppedFiles, true)
      document.removeEventListener("paste", acceptPastedFiles, true)
    }
  }, [])

  // A file shared to the installed app: the service worker redirected here and waits for "share-ready".
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !new URLSearchParams(location.search).has("shared")) return
    history.replaceState(null, "", "/")
    function receiveSharedFile(messageEvent: MessageEvent<{ type?: string; file?: File | null }>) {
      if (messageEvent.data?.type !== "shared-file") return
      if (messageEvent.data.file && isImageFile(messageEvent.data.file))
        latestHandlers.current.onImageFile(messageEvent.data.file)
      else toast.error("Nothing to upload in that share.")
    }
    navigator.serviceWorker.addEventListener("message", receiveSharedFile)
    navigator.serviceWorker.startMessages()
    void navigator.serviceWorker.ready.then((serviceWorkerRegistration) => {
      ;(navigator.serviceWorker.controller ?? serviceWorkerRegistration.active)?.postMessage("share-ready")
    })
    return () => navigator.serviceWorker.removeEventListener("message", receiveSharedFile)
  }, [])

  return { dragCoverIsShown }
}
