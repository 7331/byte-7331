// The device's uploads ([uploads]): read from IndexedDB once, newest first, with object URLs for the stored
// thumbnails. Links that expired more than a day ago are forgotten on load.
import { useCallback, useEffect, useRef, useState } from "react"

import { formatDayAndTime, formatRemainingTimeShort } from "@/lib/display_formatting"
import {
  expiredShelfGraceMilliseconds,
  imageExtensionsByContentType,
  type ShelfItem,
  type ShelfRecord,
} from "@/lib/media_upload_types"
import { deleteShelfRecord, readAllShelfRecords, saveShelfRecord } from "@/lib/upload_history_database"

export function buildAbsoluteUrl(relativeOrAbsoluteUrl: string): string {
  return new URL(relativeOrAbsoluteUrl, location.origin).href
}

export function buildPublicLabel(mediaId: string, { contentType }: { contentType: string }): string {
  return `image-${mediaId.slice(0, 8)}.${imageExtensionsByContentType[contentType] || "img"}`
}

export const isExpiredShelfRecord = (
  shelfRecord: Pick<ShelfRecord, "expiresAt">,
  { currentTime }: { currentTime: number },
): boolean => shelfRecord.expiresAt <= currentTime

// "expires in 1 h · today 12:24", or when it expired.
export function describeShelfItemExpiry(
  shelfItem: Pick<ShelfItem, "expiresAt">,
  { currentTime }: { currentTime: number },
): string {
  if (shelfItem.expiresAt <= currentTime) return `expired ${formatDayAndTime(shelfItem.expiresAt)}`
  return `expires in ${formatRemainingTimeShort(shelfItem.expiresAt, { currentTime })} · ${formatDayAndTime(shelfItem.expiresAt)}`
}

const sortNewestFirst = (shelfItems: ShelfItem[]): ShelfItem[] =>
  [...shelfItems].sort((leftItem, rightItem) => rightItem.createdAt - leftItem.createdAt)

function buildShelfItemFromRecord(storedRecord: ShelfRecord): ShelfItem {
  return {
    ...storedRecord,
    previewUrl: storedRecord.thumbnail
      ? URL.createObjectURL(storedRecord.thumbnail)
      : buildAbsoluteUrl(storedRecord.url),
    previewIsObjectUrl: Boolean(storedRecord.thumbnail),
  }
}

export function useUploadShelf() {
  const [shelfItems, setShelfItems] = useState<ShelfItem[]>([])
  const shelfItemsReference = useRef<ShelfItem[]>([])
  useEffect(() => {
    shelfItemsReference.current = shelfItems
  })

  useEffect(() => {
    let isStillMounted = true
    void readAllShelfRecords().then((storedRecords) => {
      if (!isStillMounted) return
      const forgetBefore = Date.now() - expiredShelfGraceMilliseconds
      const restoredItems: ShelfItem[] = []
      for (const storedRecord of storedRecords ?? []) {
        if (storedRecord.expiresAt <= forgetBefore) {
          void deleteShelfRecord(storedRecord.id)
          continue
        }
        restoredItems.push(buildShelfItemFromRecord(storedRecord))
      }
      setShelfItems((currentItems) => sortNewestFirst([...currentItems, ...restoredItems]))
    })
    return () => {
      isStillMounted = false
    }
  }, [])
  // The stored thumbnails' object URLs go with the shelf.
  useEffect(
    () => () => {
      for (const shelfItem of shelfItemsReference.current)
        if (shelfItem.previewIsObjectUrl) URL.revokeObjectURL(shelfItem.previewUrl)
    },
    [],
  )

  const addShelfItem = useCallback(async (newRecord: ShelfRecord): Promise<ShelfItem> => {
    await saveShelfRecord(newRecord)
    const newItem = buildShelfItemFromRecord(newRecord)
    setShelfItems((currentItems) =>
      sortNewestFirst([newItem, ...currentItems.filter((currentItem) => currentItem.id !== newItem.id)]),
    )
    return newItem
  }, [])

  const removeShelfItem = useCallback((removedItem: ShelfItem) => {
    if (removedItem.previewIsObjectUrl) URL.revokeObjectURL(removedItem.previewUrl)
    void deleteShelfRecord(removedItem.id)
    setShelfItems((currentItems) => currentItems.filter((currentItem) => currentItem.id !== removedItem.id))
  }, [])

  return { shelfItems, addShelfItem, removeShelfItem }
}
