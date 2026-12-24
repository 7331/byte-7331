// What the page uploads and remembers: limits, accepted types, a picked file on its way, and the shelf's records.

export const maximumUploadBytes = 25 * 1024 * 1024
export const thumbnailEdgePixels = 320
export const editorMaximumEdgePixels = 2048
export const uploadMaximumEdgePixels = 4096
// Expired server links stay on the shelf this long after expiring, then are forgotten.
export const expiredShelfGraceMilliseconds = 24 * 3600 * 1000
export const defaultLifetimeSeconds = 86400
export const uploadTimeoutMilliseconds = 120000

export const imageExtensionsByContentType: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
}
export const possiblyAnimatedContentTypes = new Set(["image/gif", "image/webp"])
export const acceptedImageTypes = "image/png,image/jpeg,image/gif,image/webp"

// Any lifetime the server accepts (configuration.blood: a minute to a year); the composer offers these presets
// and a custom one (components/image_lifetime_choice.tsx).
export const minimumLifetimeSeconds = 60
export const maximumLifetimeSeconds = 365 * 86400
export const lifetimePresets = [
  { seconds: 900, label: "15 min" },
  { seconds: 3600, label: "1 hour" },
  { seconds: 86400, label: "1 day" },
  { seconds: 7 * 86400, label: "7 days" },
  { seconds: 30 * 86400, label: "30 days" },
  { seconds: 365 * 86400, label: "1 year" },
] as const
export const lifetimeUnits = [
  { name: "minutes", label: "min", seconds: 60 },
  { name: "hours", label: "hours", seconds: 3600 },
  { name: "days", label: "days", seconds: 86400 },
] as const
export type LifetimeUnit = (typeof lifetimeUnits)[number]

export interface MarkerRenderSettings {
  width: number
  height: number
  imageType: string
  imageQuality: number
}

// A picked (or edited) file before and during its upload. Replaced, never mutated, when the editor changes it.
export interface PendingUpload {
  originalFile: File
  uploadFile: File | Blob
  contentType: string
  byteCount: number
  previewUrl: string
  canEdit: boolean
}

// One upload as kept in IndexedDB.
export interface ShelfRecord {
  id: string
  url: string
  editKey: string
  burnsAfterOpening: boolean
  expiresAt: number
  createdAt: number
  label: string
  bytes: number
  contentType: string
  thumbnail: Blob | null
}

export interface ShelfItem extends ShelfRecord {
  previewUrl: string
  previewIsObjectUrl: boolean
}

export interface CreatedMedia {
  url: string
  id: string
  expires_at: string
  edit_key: string
}
