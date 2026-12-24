// Guesses what a text is written in, for its colours only: the text itself never changes.
import highlightJs from "highlight.js/lib/common"

const detectedCodeLanguages = [
  "php",
  "json",
  "javascript",
  "python",
  "bash",
  "xml",
  "css",
  "sql",
  "go",
  "rust",
  "yaml",
  "cpp",
]
const maximumDetectionSampleLength = 12_000

export function detectTextFormat(content: string): string {
  if (content.length > 100_000 || content.includes("\0")) return "markdown"
  const source = content.trimStart()
  // Only PHP starts like this, however short the text is.
  if (/^<\?(?:php\b|=)/i.test(source)) return "php"
  // Markdown comes before the other languages, because it often has code inside.
  if (/^(?: {0,3}#{1,6}\s| {0,3}(?:`{3,}|~{3,})| {0,3}(?:[-*+] |\d+\. )| {0,3}> )/m.test(source)) return "markdown"
  if (/^(?:echo\s+|namespace\s+[\w\\]+;|\$[\w]+\s*=)/m.test(source)) return "php"
  if (/^(?:export\s+)?(?:interface|type)\s+\w+[\s<{=]/m.test(source)) return "typescript"
  if (/^[{[]/.test(source)) {
    try {
      JSON.parse(source)
      return "json"
    } catch {
      /* Other code can start with a brace. */
    }
  }
  if (!/[{};=]|^\s*(?:def|class|import|from)\b/m.test(source)) return "markdown"
  const result = highlightJs.highlightAuto(source.slice(0, maximumDetectionSampleLength), detectedCodeLanguages)
  // Not sure enough: call it Markdown, which suits plain writing too.
  if (!result.language || result.relevance < 3) return "markdown"
  return result.language === "xml" ? "html" : result.language
}
