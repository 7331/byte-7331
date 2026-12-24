// Lines of a paste, as the composer's and the viewer's gutters count and size them.

// The viewer's text is no field, so phones get the desktop's 13px and more of each line fits.
export const readingCodeLineClassName = "[--code-line-height:20px] text-[13px] leading-(--code-line-height)"

// Ghostbin's line numbers: small, dim, a hairline on their right, brighter under the pointer.
export const lineNumberGutterClassName = "border-r border-[#3d3d3d] font-mono text-[11px] text-faint select-none"

export function countLines(text: string): number {
  let lineCount = 1
  for (let newlineIndex = text.indexOf("\n"); newlineIndex !== -1; newlineIndex = text.indexOf("\n", newlineIndex + 1))
    lineCount += 1
  return lineCount
}
