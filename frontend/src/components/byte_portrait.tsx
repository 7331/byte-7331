// The site's character, drawn on a 144 by 99 grid: shown at 144 or 288 pixels wide so his pixels stay square. He holds
// still for people who ask for less motion.
import movingPortraitUrl from "@/assets/byte.webp"
import stillPortraitUrl from "@/assets/byte_still.webp"
import { cn } from "@/lib/utils"

export function BytePortrait({ scale, className }: { scale: 1 | 2; className?: string }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={stillPortraitUrl} />
      <img
        src={movingPortraitUrl}
        alt=""
        width={144 * scale}
        height={99 * scale}
        draggable={false}
        className={cn("pointer-events-none select-none [image-rendering:pixelated]", className)}
      />
    </picture>
  )
}
