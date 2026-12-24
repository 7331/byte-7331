import { memo, useMemo } from "react"

export const LineNumberColumn = memo(function LineNumberColumn({ lineCount }: { lineCount: number }) {
  const lineNumberText = useMemo(
    () => Array.from({ length: lineCount }, (_, lineIndex) => lineIndex + 1).join("\n"),
    [lineCount],
  )
  return <span className="block min-w-[2.25rem] px-1.5 text-right whitespace-pre tabular-nums">{lineNumberText}</span>
})
