// Server-hosted images: `POST /api/media` (the bytes, with a lifetime), `POST /api/media/{id}/open` for one that burns
// and `DELETE /api/media/{id}` with the edit key. Uploads go over XMLHttpRequest because fetch() reports no upload progress.
import { ApplicationApiFailure, noConnectionMessage, requestApplicationApi } from "@/lib/paste_api"
import { uploadTimeoutMilliseconds, type CreatedMedia } from "@/lib/media_upload_types"

class UploadFailure extends Error {
  constructor(message: string) {
    super(message)
    this.name = "UploadFailure"
  }
}

// The visitor pressed Cancel; not an error worth a red line.
export class UploadCancelled extends UploadFailure {
  constructor() {
    super("Upload cancelled.")
    this.name = "UploadCancelled"
  }
}

// Aborts the request when the signal fires, and rejects with UploadCancelled.
function abortRequestOnSignal(
  request: XMLHttpRequest,
  { abortSignal, reject }: { abortSignal: AbortSignal; reject: (reason: UploadFailure) => void },
): void {
  if (abortSignal.aborted) {
    reject(new UploadCancelled())
    return
  }
  abortSignal.addEventListener("abort", () => request.abort(), { once: true })
  request.addEventListener("abort", () => reject(new UploadCancelled()))
}

export function uploadToServer(
  imageBlob: Blob,
  {
    lifetimeSeconds,
    burnsAfterOpening,
    onProgress,
    abortSignal,
  }: {
    lifetimeSeconds: number
    burnsAfterOpening: boolean
    onProgress(percent: number): void
    abortSignal: AbortSignal
  },
): Promise<CreatedMedia> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    abortRequestOnSignal(request, { abortSignal, reject })
    request.open("POST", `/api/media?expires_in_seconds=${lifetimeSeconds}&burns_after_opening=${burnsAfterOpening}`)
    request.responseType = "json"
    request.timeout = uploadTimeoutMilliseconds
    request.upload.addEventListener("progress", (progressEvent) => {
      if (progressEvent.lengthComputable) onProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100))
    })
    request.addEventListener("load", () => {
      const responseBody = request.response as CreatedMedia | null
      if (request.status >= 200 && request.status < 300 && responseBody) {
        resolve(responseBody)
        return
      }
      reject(new UploadFailure(new ApplicationApiFailure(request.status).message))
    })
    request.addEventListener("error", () => reject(new UploadFailure(noConnectionMessage)))
    request.addEventListener("timeout", () => reject(new UploadFailure("The upload timed out.")))
    request.send(imageBlob)
  })
}

// Takes an image that burns off the server: the answer is the only copy left.
export async function openBurningImage(mediaId: string): Promise<ArrayBuffer> {
  const response = await fetch(`/api/media/${mediaId}/open`, { method: "POST" }).catch(() => {
    throw new Error(noConnectionMessage)
  })
  if (!response.ok) throw new ApplicationApiFailure(response.status)
  return response.arrayBuffer()
}

// A 404 counts as deleted: the link expired or was deleted already.
export async function deleteFromServer(mediaId: string, { editKey }: { editKey: string }): Promise<void> {
  try {
    await requestApplicationApi<boolean>(`/api/media/${mediaId}`, { method: "DELETE", editKey })
  } catch (deletionFailure) {
    if (deletionFailure instanceof ApplicationApiFailure && deletionFailure.status === 404) return
    throw deletionFailure
  }
}
