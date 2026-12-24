// What the browser does to a picked image: redraws it without metadata, makes a thumbnail for the shelf, and spots
// animations (redrawing would flatten them, so they are sent as they are).
import { thumbnailEdgePixels, uploadMaximumEdgePixels } from "@/lib/media_upload_types"

export const createThumbnailBlob = (mediaFile: Blob): Promise<Blob | null> =>
  redrawImage(mediaFile, { edgePixels: thumbnailEdgePixels, imageType: "image/jpeg", imageQuality: 0.76 })

// Only the pixels survive a canvas: no location, camera or date, and the rotation is applied.
export async function removeImageMetadata(imageFile: Blob): Promise<Blob> {
  const redrawnImage = await redrawImage(imageFile, {
    edgePixels: uploadMaximumEdgePixels,
    imageType: imageFile.type,
    imageQuality: 0.92,
  })
  if (!redrawnImage) throw new Error("This browser couldn't remove the image's metadata.")
  return redrawnImage
}

async function redrawImage(
  mediaFile: Blob,
  { edgePixels, imageType, imageQuality }: { edgePixels: number; imageType: string; imageQuality: number },
): Promise<Blob | null> {
  const bitmap = await createImageBitmap(mediaFile)
  const scale = Math.min(1, edgePixels / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve) => canvas.toBlob(resolve, imageType, imageQuality))
}

// GIFs count as animated; a WebP is animated when its header carries an ANIM chunk.
export async function isAnimatedImage(imageFile: File): Promise<boolean> {
  if (imageFile.type === "image/gif") return true
  if (imageFile.type !== "image/webp") return false
  const headerBytes = new Uint8Array(await imageFile.slice(0, 64).arrayBuffer())
  return headerBytes.some(
    (headerByte, byteIndex) =>
      headerByte === 0x41 &&
      headerBytes[byteIndex + 1] === 0x4e &&
      headerBytes[byteIndex + 2] === 0x49 &&
      headerBytes[byteIndex + 3] === 0x4d,
  )
}
