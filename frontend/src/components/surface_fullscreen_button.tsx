import { Maximize2, Minimize2 } from "lucide-react"
import { vibrateBriefly } from "@/lib/haptic_feedback"
import { Button } from "@/components/buttons"

export function SurfaceFullscreenButton({ isFullscreen, onToggle }: { isFullscreen: boolean; onToggle(): void }) {
  return (
    <Button
      variant="plain"
      icon={isFullscreen ? Minimize2 : Maximize2}
      className="size-10 p-0"
      aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
      title={isFullscreen ? "Exit fullscreen (Esc)" : "Fullscreen"}
      aria-pressed={isFullscreen}
      onClick={() => {
        onToggle()
        vibrateBriefly()
      }}
    />
  )
}
