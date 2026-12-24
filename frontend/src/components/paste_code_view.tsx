// A paste's text beside Ghostbin's line numbers, which stay put while long lines scroll sideways. A click on a number
// picks that line (the viewer links it as #L12) and a lighter bar sits under it; a `#L300` link scrolls its line to the
// middle of the screen. The gutter is one text block (components/line_number_column.tsx), so a long paste costs one node,
// not one per line.
import { useEffect, useRef, type MouseEvent, type ReactNode } from "react"

import { LineNumberColumn } from "@/components/line_number_column"
import { lineNumberGutterClassName, readingCodeLineClassName } from "@/lib/code_lines"
import { cn } from "@/lib/utils"

// Room above the first line and below the last; the gutter and the text share it so their lines align.
const codeVerticalPaddingClassName = "pt-2 pb-8"

export function PasteCodeView({
  lineCount,
  selectedLineNumber,
  lineScrollRequest,
  onSelectLine,
  children,
}: {
  lineCount: number
  // Already within 1..lineCount.
  selectedLineNumber: number | null
  // Bumped when the address asks for a line (on load, on a hash change): the line scrolls into view then, and not
  // when a click in the gutter picked it.
  lineScrollRequest: number
  onSelectLine(lineNumber: number): void
  children: ReactNode
}) {
  const selectedLineBar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (lineScrollRequest > 0) selectedLineBar.current?.scrollIntoView({ block: "center" })
  }, [lineScrollRequest])

  function selectClickedLine(clickEvent: MouseEvent<HTMLDivElement>) {
    const gutterElement = clickEvent.currentTarget
    const gutterStyle = getComputedStyle(gutterElement)
    const lineHeightPixels = Number.parseFloat(gutterStyle.lineHeight)
    const offsetPixels =
      clickEvent.clientY - gutterElement.getBoundingClientRect().top - Number.parseFloat(gutterStyle.paddingTop)
    if (!lineHeightPixels || offsetPixels < 0) return
    onSelectLine(Math.min(lineCount, Math.floor(offsetPixels / lineHeightPixels) + 1))
  }

  // The bar and the bright number move by transform, so picking another line slides them there.
  const selectedLineOffset = selectedLineNumber
    ? { transform: `translateY(calc(0.5rem + ${selectedLineNumber - 1} * var(--code-line-height)))` }
    : undefined
  return (
    <div className={cn("relative flex min-h-full w-max min-w-full", readingCodeLineClassName)}>
      <div
        aria-hidden="true"
        onClick={selectClickedLine}
        className={cn(
          "sticky left-0 z-10 shrink-0 cursor-pointer bg-page pl-[env(safe-area-inset-left)] hover:text-dim print:hidden",
          lineNumberGutterClassName,
          codeVerticalPaddingClassName,
        )}
      >
        <LineNumberColumn lineCount={lineCount} />
        {selectedLineNumber ? (
          <span
            className="absolute top-0 right-0 left-0 h-(--code-line-height) bg-selected-line px-1.5 text-right text-ink tabular-nums"
            style={selectedLineOffset}
          >
            {selectedLineNumber}
          </span>
        ) : null}
      </div>
      <div className="relative min-w-0 flex-1 pr-[max(0.75rem,env(safe-area-inset-right))] pl-2.5">
        {selectedLineNumber ? (
          <div
            ref={selectedLineBar}
            id="selected_line_bar"
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 -left-2.5 h-(--code-line-height) bg-selected-line"
            style={selectedLineOffset}
          />
        ) : null}
        <pre
          id="paste_content_view"
          className={cn("relative m-0 w-max min-w-full font-mono whitespace-pre", codeVerticalPaddingClassName)}
        >
          {children}
        </pre>
      </div>
    </div>
  )
}
