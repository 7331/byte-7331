import { useEffect, useState } from "react"
import highlightJs from "highlight.js/lib/core"
import type { LanguageFn } from "highlight.js"

import "./paste_highlighted_text.css"

const languageDefinitionLoaders: Record<string, () => Promise<{ default: LanguageFn }>> = {
  php: () => import("highlight.js/lib/languages/php"),
  python: () => import("highlight.js/lib/languages/python"),
  javascript: () => import("highlight.js/lib/languages/javascript"),
  typescript: () => import("highlight.js/lib/languages/typescript"),
  json: () => import("highlight.js/lib/languages/json"),
  bash: () => import("highlight.js/lib/languages/bash"),
  xml: () => import("highlight.js/lib/languages/xml"),
  css: () => import("highlight.js/lib/languages/css"),
  markdown: () => import("highlight.js/lib/languages/markdown"),
  sql: () => import("highlight.js/lib/languages/sql"),
  go: () => import("highlight.js/lib/languages/go"),
  rust: () => import("highlight.js/lib/languages/rust"),
  yaml: () => import("highlight.js/lib/languages/yaml"),
  cpp: () => import("highlight.js/lib/languages/cpp"),
}
const canonicalLanguageNames: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  shell: "bash",
  sh: "bash",
  html: "xml",
  yml: "yaml",
  c: "cpp",
  "c++": "cpp",
}
const pasteHighlighter = highlightJs.newInstance()

export function PasteHighlightedText({ content, language }: { content: string; language: string }) {
  const [highlightedText, setHighlightedText] = useState<{ content: string; language: string; markup: string } | null>(
    null,
  )

  useEffect(() => {
    if (content.includes("\0")) return
    let requestIsActive = true
    async function highlightSource() {
      const detectedLanguage =
        language === "auto"
          ? await import("@/lib/automatic_text_format").then(({ detectTextFormat }) => detectTextFormat(content))
          : language
      if (!requestIsActive || (language === "auto" && detectedLanguage === "markdown")) return
      const normalizedLanguage = detectedLanguage.toLowerCase()
      const canonicalLanguage = Object.hasOwn(canonicalLanguageNames, normalizedLanguage)
        ? canonicalLanguageNames[normalizedLanguage]!
        : normalizedLanguage
      if (!Object.hasOwn(languageDefinitionLoaders, canonicalLanguage)) return
      const { default: languageDefinition } = await languageDefinitionLoaders[canonicalLanguage]!()
      if (!requestIsActive) return
      if (!pasteHighlighter.getLanguage(canonicalLanguage)) {
        pasteHighlighter.registerLanguage(canonicalLanguage, languageDefinition)
      }
      const markup = pasteHighlighter
        .highlight(content, { language: canonicalLanguage, ignoreIllegals: true })
        // Character references keep CRLF source exact when the browser parses the markup.
        .value.replaceAll("\r", "&#13;")
      setHighlightedText({ content, language, markup })
    }
    void highlightSource().catch(() => {
      /* Keep the source if detection fails. */
    })
    return () => {
      requestIsActive = false
    }
  }, [content, language])

  if (!highlightedText || highlightedText.content !== content || highlightedText.language !== language) {
    return <>{content}</>
  }
  // Safe to insert: highlight.js escapes the text and only puts its own spans around it.
  // https://raw.githubusercontent.com/highlightjs/highlight.js/main/src/lib/html_renderer.js
  // https://raw.githubusercontent.com/highlightjs/highlight.js/main/src/lib/utils.js
  return <span className="paste_syntax_highlighting" dangerouslySetInnerHTML={{ __html: highlightedText.markup }} />
}
