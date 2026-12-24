// Shows saved Markdown. HTML inside it is never run.
import { lazy, memo, Suspense } from "react"
import Markdown, { defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"

const PasteHighlightedText = lazy(async () => ({
  default: (await import("@/components/paste_highlighted_text")).PasteHighlightedText,
}))

function safeMarkdownUrl(value: string): string {
  const transformedUrl = defaultUrlTransform(value)
  if (!transformedUrl) return ""
  try {
    const url = new URL(transformedUrl, location.href)
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? transformedUrl : ""
  } catch {
    return ""
  }
}

export const MarkdownPreview = memo(function MarkdownPreview({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={safeMarkdownUrl}
        components={{
          code: ({ className, children }) => {
            const language = /(?:^|\s)language-([\w+-]+)/.exec(className ?? "")?.[1]
            const source = String(children ?? "")
            return (
              <code className={className}>
                {(language || source.includes("\n")) && source.length <= 100_000 ? (
                  <Suspense fallback={source}>
                    <PasteHighlightedText content={source} language={language ?? "auto"} />
                  </Suspense>
                ) : (
                  children
                )}
              </code>
            )
          },
          a: ({ children, href, title }) => (
            <a href={href} title={title} target="_blank" rel="noreferrer noopener">
              {children}
            </a>
          ),
          img: ({ src, alt }) => {
            // The page only loads images from this site, so any other image becomes a link.
            if (!src) return <span>{alt}</span>
            try {
              if (new URL(src, location.href).origin !== location.origin)
                return (
                  <a href={src} target="_blank" rel="noreferrer noopener">
                    {alt || "Image"}
                  </a>
                )
              return <img src={src} loading="lazy" referrerPolicy="no-referrer" alt={alt ?? ""} />
            } catch {
              return <span>{alt}</span>
            }
          },
        }}
      >
        {content}
      </Markdown>
    </div>
  )
})
