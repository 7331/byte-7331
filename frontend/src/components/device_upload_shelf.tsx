// This browser's uploads, newest first, as square thumbnails with the time left on each link. An expired link stays
// greyed for a day (its local thumbnail shows what it was).
import { describeShelfItemExpiry, isExpiredShelfRecord } from "@/hooks/use_upload_shelf"
import { formatRemainingTimeShort } from "@/lib/display_formatting"
import type { ShelfItem } from "@/lib/media_upload_types"
import { cn } from "@/lib/utils"

export function DeviceUploadShelf({
  shelfItems,
  currentTime,
  onOpenShelfItem,
}: {
  shelfItems: ShelfItem[]
  currentTime: number
  onOpenShelfItem(shelfItemIndex: number): void
}) {
  return (
    <ul id="upload_shelf" aria-label="Uploads on this device" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {shelfItems.map((shelfItem, shelfItemIndex) => {
        const shelfItemIsExpired = isExpiredShelfRecord(shelfItem, { currentTime })
        return (
          <li key={shelfItem.id}>
            <button
              type="button"
              data-testid="shelf_item"
              data-expired={shelfItemIsExpired}
              aria-label={`${shelfItem.label}, ${describeShelfItemExpiry(shelfItem, { currentTime })}`}
              onClick={() => onOpenShelfItem(shelfItemIndex)}
              className="group relative block aspect-square w-full overflow-hidden rounded-[4px] border border-well-border bg-page transition-colors duration-100 hover:border-accent"
            >
              <img
                src={shelfItem.previewUrl}
                alt=""
                decoding="async"
                className={cn("size-full object-cover", shelfItemIsExpired && "opacity-40 grayscale")}
              />
              <span className="absolute bottom-1 left-1 rounded-[3px] bg-black/70 px-1.5 text-[11px] text-ink tabular-nums">
                {formatRemainingTimeShort(shelfItem.expiresAt, { currentTime })}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
