// The composer's image mode, one upload from pick to link: "selected" (thumbnail, lifetime, mark up), "progress"
// (cancellable) and "result" (the link, copied at once). No stage means the image picker is empty. The file goes
// to `POST /api/media` without its metadata; the link is kept on this device's shelf.
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { vibrateBriefly } from "@/lib/haptic_feedback"
import { buildAbsoluteUrl, buildPublicLabel } from "@/hooks/use_upload_shelf"
import { shareLinkWithShareSheet, tryCopyTextToClipboard } from "@/lib/clipboard_and_sharing"
import { createThumbnailBlob, isAnimatedImage, removeImageMetadata } from "@/lib/image_preparation"
import {
  imageExtensionsByContentType,
  maximumUploadBytes,
  possiblyAnimatedContentTypes,
  type PendingUpload,
  type ShelfItem,
  type ShelfRecord,
} from "@/lib/media_upload_types"
import { endWithFullStop } from "@/lib/paste_api"
import { encryptImage } from "@/lib/paste_encryption"
import { UploadCancelled, uploadToServer } from "@/lib/server_upload"

export type UploadFlowStage = "selected" | "progress" | "result"

export interface UploadFlowNote {
  text: string
  tone: "plain" | "error"
}

export interface PendingImageDimensions {
  width: number
  height: number
}

async function readImageDimensions(imageBlob: Blob): Promise<PendingImageDimensions | null> {
  try {
    const bitmap = await createImageBitmap(imageBlob)
    const imageDimensions = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return imageDimensions
  } catch {
    return null
  }
}

export function useUploadFlow({
  selectedLifetimeSeconds,
  addShelfItem,
}: {
  selectedLifetimeSeconds: number
  addShelfItem(newRecord: ShelfRecord): Promise<ShelfItem>
}) {
  const [uploadFlowStage, setUploadFlowStage] = useState<UploadFlowStage | null>(null)
  const [pendingUpload, setPendingUpload] = useState<PendingUpload | null>(null)
  const [pendingImageDimensions, setPendingImageDimensions] = useState<PendingImageDimensions | null>(null)
  const [uploadFlowNote, setUploadFlowNote] = useState<UploadFlowNote | null>(null)
  const [uploadProgressPercent, setUploadProgressPercent] = useState(0)
  const [uploadedShelfItem, setUploadedShelfItem] = useState<ShelfItem | null>(null)
  const [resultCopyStateText, setResultCopyStateText] = useState("")
  const [burnsAfterOpening, setBurnsAfterOpening] = useState(false)
  // The pending upload the running upload belongs to; a result for an upload the visitor left is dropped.
  const pendingUploadReference = useRef<PendingUpload | null>(null)
  const uploadAbortController = useRef<AbortController | null>(null)

  const imageSelectionSequence = useRef(0)

  // Leaving the home page stops a running upload and drops the preview.
  // https://react.dev/reference/react/useEffect#connecting-to-an-external-system
  useEffect(
    () => () => {
      imageSelectionSequence.current += 1
      uploadAbortController.current?.abort()
      uploadAbortController.current = null
      if (pendingUploadReference.current) URL.revokeObjectURL(pendingUploadReference.current.previewUrl)
      pendingUploadReference.current = null
    },
    [],
  )

  const replacePendingUpload = useCallback((nextPendingUpload: PendingUpload | null) => {
    const previousPendingUpload = pendingUploadReference.current
    if (previousPendingUpload && previousPendingUpload.previewUrl !== nextPendingUpload?.previewUrl) {
      URL.revokeObjectURL(previousPendingUpload.previewUrl)
    }
    pendingUploadReference.current = nextPendingUpload
    setPendingUpload(nextPendingUpload)
    setPendingImageDimensions(null)
    if (nextPendingUpload)
      void readImageDimensions(nextPendingUpload.uploadFile).then((imageDimensions) => {
        if (pendingUploadReference.current === nextPendingUpload) setPendingImageDimensions(imageDimensions)
      })
  }, [])

  // Back to the empty picker. A running upload stops.
  const resetImageUpload = useCallback(() => {
    imageSelectionSequence.current += 1
    uploadAbortController.current?.abort()
    uploadAbortController.current = null
    replacePendingUpload(null)
    setUploadedShelfItem(null)
    setUploadFlowNote(null)
    setUploadFlowStage(null)
  }, [replacePendingUpload])

  const showSelectedStage = useCallback((noteText = "", { tone = "plain" }: { tone?: UploadFlowNote["tone"] } = {}) => {
    setUploadFlowNote(noteText ? { text: noteText, tone } : null)
    setUploadFlowStage("selected")
  }, [])

  const isUploadRunning = uploadFlowStage === "progress"

  const acceptPickedImage = useCallback(
    async (pickedFile: File) => {
      if (isUploadRunning) {
        toast.error("Wait for the current upload to finish.")
        return
      }
      if (!imageExtensionsByContentType[pickedFile.type] || pickedFile.size > maximumUploadBytes) {
        toast.error("Choose a PNG, JPG, GIF or WebP under 25 MB.")
        return
      }
      const selectionSequence = ++imageSelectionSequence.current
      setUploadedShelfItem(null)
      const isAnimated =
        possiblyAnimatedContentTypes.has(pickedFile.type) && (await isAnimatedImage(pickedFile).catch(() => true))
      if (selectionSequence !== imageSelectionSequence.current) return
      replacePendingUpload({
        originalFile: pickedFile,
        uploadFile: pickedFile,
        contentType: pickedFile.type,
        byteCount: pickedFile.size,
        previewUrl: URL.createObjectURL(pickedFile),
        canEdit: !isAnimated,
      })
      showSelectedStage(isAnimated ? "animated · kept as is, no mark up" : "")
    },
    [isUploadRunning, replacePendingUpload, showSelectedStage],
  )

  const settleFinishedUpload = useCallback(
    async (
      uploadedPending: PendingUpload,
      storedUpload: Pick<ShelfRecord, "id" | "url" | "editKey" | "burnsAfterOpening" | "expiresAt">,
    ) => {
      const thumbnailBlob = await createThumbnailBlob(uploadedPending.uploadFile).catch(() => null)
      const newShelfItem = await addShelfItem({
        ...storedUpload,
        createdAt: Date.now(),
        label: buildPublicLabel(storedUpload.id, { contentType: uploadedPending.contentType }),
        bytes: uploadedPending.byteCount,
        contentType: uploadedPending.contentType,
        thumbnail: thumbnailBlob,
      })
      if (pendingUploadReference.current !== uploadedPending) return
      setUploadedShelfItem(newShelfItem)
      setResultCopyStateText("")
      setUploadFlowStage("result")
      vibrateBriefly()
      const linkWasCopied = await tryCopyTextToClipboard(buildAbsoluteUrl(newShelfItem.url))
      setResultCopyStateText(linkWasCopied ? "copied to the clipboard" : "")
    },
    [addShelfItem],
  )

  const uploadPendingFile = useCallback(async () => {
    const uploadingPending = pendingUploadReference.current
    if (!uploadingPending || isUploadRunning || uploadAbortController.current) return
    const abortController = new AbortController()
    uploadAbortController.current = abortController
    setUploadProgressPercent(0)
    setUploadFlowNote(null)
    setUploadFlowStage("progress")
    try {
      // An edited image was already redrawn, and an animated one can't be.
      const isUntouchedStill = uploadingPending.canEdit && uploadingPending.uploadFile === uploadingPending.originalFile
      const cleanImage = isUntouchedStill
        ? await removeImageMetadata(uploadingPending.uploadFile)
        : uploadingPending.uploadFile
      const encryption = burnsAfterOpening ? await encryptImage(cleanImage) : null
      const createdMedia = await uploadToServer(encryption?.sealedImage ?? cleanImage, {
        lifetimeSeconds: selectedLifetimeSeconds,
        burnsAfterOpening,
        onProgress: setUploadProgressPercent,
        abortSignal: abortController.signal,
      })
      await settleFinishedUpload(uploadingPending, {
        id: createdMedia.id,
        url: encryption ? `${createdMedia.url}#key=${encryption.key}` : createdMedia.url,
        editKey: createdMedia.edit_key,
        burnsAfterOpening,
        expiresAt: new Date(createdMedia.expires_at).getTime(),
      })
    } catch (uploadError) {
      if (pendingUploadReference.current !== uploadingPending) return
      if (uploadError instanceof UploadCancelled) {
        showSelectedStage("upload cancelled")
        return
      }
      showSelectedStage(endWithFullStop((uploadError as Error).message), { tone: "error" })
    } finally {
      if (uploadAbortController.current === abortController) uploadAbortController.current = null
    }
  }, [burnsAfterOpening, isUploadRunning, selectedLifetimeSeconds, settleFinishedUpload, showSelectedStage])

  const cancelRunningUpload = useCallback(() => uploadAbortController.current?.abort(), [])

  // An edit from the editor replaces the pending file and returns to "selected".
  const applyEditedImage = useCallback(
    (renderedBlob: Blob | null) => {
      const editedPending = pendingUploadReference.current
      if (!editedPending) return
      if (renderedBlob) {
        const renderedContentType = renderedBlob.type || "image/png"
        replacePendingUpload({
          ...editedPending,
          uploadFile: renderedBlob,
          contentType: renderedContentType,
          byteCount: renderedBlob.size,
          previewUrl: URL.createObjectURL(renderedBlob),
        })
      }
      showSelectedStage()
    },
    [replacePendingUpload, showSelectedStage],
  )

  const copyResultLink = useCallback(async () => {
    if (!uploadedShelfItem) return
    const linkWasCopied = await tryCopyTextToClipboard(buildAbsoluteUrl(uploadedShelfItem.url))
    if (linkWasCopied) {
      setResultCopyStateText("copied to the clipboard")
      vibrateBriefly()
    } else toast.error("Could not copy the link. Select it and copy it.")
  }, [uploadedShelfItem])

  const shareResultLink = useCallback(async () => {
    if (!uploadedShelfItem) return
    if ((await shareLinkWithShareSheet(buildAbsoluteUrl(uploadedShelfItem.url))) === "failed")
      toast.error("Could not open sharing.")
  }, [uploadedShelfItem])

  return {
    uploadFlowStage,
    pendingUpload,
    pendingImageDimensions,
    uploadFlowNote,
    uploadProgressPercent,
    uploadedShelfItem,
    resultCopyStateText,
    burnsAfterOpening,
    toggleBurnAfterOpening: () => setBurnsAfterOpening((currentlyBurns) => !currentlyBurns),
    acceptPickedImage,
    uploadPendingFile,
    cancelRunningUpload,
    resetImageUpload,
    applyEditedImage,
    showSelectedStage,
    copyResultLink,
    shareResultLink,
  }
}

export type UploadFlow = ReturnType<typeof useUploadFlow>
