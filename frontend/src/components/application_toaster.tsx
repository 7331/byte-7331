// Sonner's toasts in the site's look: a plain dark box with a line of text, no icons; errors in the danger colour. Wide
// screens get them bottom right, phones at the top, clear of the keyboard (https://sonner.emilkowal.ski/toaster).
import { Toaster } from "sonner"

import { useMediaQuery } from "@/hooks/use_media_query"

export function ApplicationToaster() {
  const viewportIsPhone = useMediaQuery("(max-width: 639px)")
  return (
    <Toaster
      theme="dark"
      position={viewportIsPhone ? "top-center" : "bottom-right"}
      icons={{ success: null, info: null, warning: null, error: null, loading: null }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full flex-col gap-0.5 rounded-[4px] border border-well-border bg-toolbar px-3.5 py-2.5 text-[13.5px] text-ink shadow-[0_8px_28px_rgba(0,0,0,0.55)]",
          error: "text-danger",
          success: "text-success",
          description: "text-dim",
        },
      }}
    />
  )
}
