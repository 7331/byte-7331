import { defaultKeymap, history, historyKeymap } from "@codemirror/commands"
import { bracketMatching, HighlightStyle, LanguageDescription, syntaxHighlighting } from "@codemirror/language"
import { Compartment, EditorState } from "@codemirror/state"
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers, placeholder } from "@codemirror/view"
import { tags } from "@lezer/highlight"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"

const maximumSyntaxLength = 100_000
const fencedPhpLanguage = LanguageDescription.of({
  name: "PHP",
  load: () => import("@codemirror/lang-php").then(({ php }) => php({ plain: true })),
})
const syntaxColours = HighlightStyle.define([
  { tag: [tags.keyword, tags.typeName, tags.bool, tags.null], color: "#66d9ef" },
  { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: "#a6e22e" },
  { tag: [tags.string, tags.special(tags.string)], color: "#e6db74" },
  { tag: [tags.number, tags.attributeName, tags.propertyName], color: "#ae81ff" },
  { tag: [tags.operator, tags.tagName], color: "#f92672" },
  { tag: tags.comment, color: "#969387" },
  { tag: tags.heading, color: "#a6e22e", fontWeight: "600" },
  { tag: tags.link, color: "#66d9ef", textDecoration: "underline" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strong, fontWeight: "600" },
])

const editorTheme = EditorView.theme(
  {
    "&": { height: "100%", color: "var(--foreground)", backgroundColor: "transparent" },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": { fontFamily: "var(--font-mono)", fontSize: "13px", lineHeight: "22px", overflow: "auto" },
    ".cm-content": { padding: "16px 0", caretColor: "var(--foreground)", minHeight: "100%" },
    ".cm-line": { padding: "0 16px" },
    ".cm-gutters": {
      backgroundColor: "var(--card)",
      color: "var(--color-faint)",
      borderRight: "1px solid var(--border)",
    },
    ".cm-lineNumbers .cm-gutterElement": { minWidth: "36px", padding: "0 8px", fontSize: "11px" },
    ".cm-activeLine": { backgroundColor: "#ffffff03" },
    ".cm-cursor": { borderLeftColor: "var(--foreground)" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
      backgroundColor: "#55555f",
    },
    ".cm-placeholder": { color: "var(--color-faint)" },
    "@media (max-width: 639px)": { ".cm-scroller": { fontSize: "16px", lineHeight: "24px" } },
  },
  { dark: true },
)

export function SourceCodeEditor({
  id,
  value,
  onValueChange,
  onSaveShortcut,
  maximumLength,
  autoFocus = false,
  className,
}: {
  id: string
  value: string
  onValueChange(nextValue: string): void
  onSaveShortcut(): void
  maximumLength: number
  autoFocus?: boolean
  className?: string
}) {
  const hostElement = useRef<HTMLDivElement>(null)
  const editorView = useRef<EditorView | null>(null)
  const initialValue = useRef(value)
  const initialAutoFocus = useRef(autoFocus)
  const [languageConfiguration] = useState(() => new Compartment())
  const changeValue = useEffectEvent(onValueChange)
  const saveContent = useEffectEvent(onSaveShortcut)

  useEffect(() => {
    if (!hostElement.current) return
    const view = new EditorView({
      parent: hostElement.current,
      state: EditorState.create({
        doc: initialValue.current,
        extensions: [
          // Split on LF only, so CRLF and mixed line endings round-trip unchanged.
          EditorState.lineSeparator.of("\n"),
          EditorState.tabSize.of(4),
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          bracketMatching(),
          syntaxHighlighting(syntaxColours),
          editorTheme,
          languageConfiguration.of([]),
          placeholder("Write or paste here…"),
          EditorView.contentAttributes.of({
            id,
            "aria-label": "Text to share",
            "aria-multiline": "true",
            spellcheck: "false",
            autocapitalize: "off",
            autocomplete: "off",
          }),
          keymap.of([
            {
              key: "Mod-Enter",
              run: () => {
                saveContent()
                return true
              },
            },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          EditorState.transactionFilter.of((transaction) => {
            if (transaction.docChanged && transaction.newDoc.length > maximumLength) {
              toast.error("This text exceeds the 2,000,000 character limit.")
              return []
            }
            return transaction
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) changeValue(update.state.doc.toString())
          }),
        ],
      }),
    })
    editorView.current = view
    if (initialAutoFocus.current) view.focus()
    return () => {
      editorView.current = null
      view.destroy()
    }
  }, [id, maximumLength, languageConfiguration])

  // A dropped file changes the text from outside, and you can still undo it.
  useEffect(() => {
    const view = editorView.current
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    }
  }, [value])

  useEffect(() => {
    let isCurrent = true
    const view = editorView.current
    if (!view) return
    if (!value || value.length > maximumSyntaxLength) {
      view.dispatch({ effects: languageConfiguration.reconfigure([]) })
      return
    }
    // Guess the language once you stop typing for a moment.
    const timer = window.setTimeout(() => {
      void Promise.all([import("@/lib/automatic_text_format"), import("@codemirror/language-data")])
        .then(async ([{ detectTextFormat }, { languages }]) => {
          const language = detectTextFormat(value)
          const description = languages.find(
            (candidate) => candidate.name.toLowerCase() === language || candidate.alias.includes(language),
          )
          const support =
            language === "php"
              ? await import("@codemirror/lang-php").then(({ php }) =>
                  php({ plain: !value.trimStart().startsWith("<?") }),
                )
              : language === "markdown"
                ? await import("@codemirror/lang-markdown").then(({ markdown }) =>
                    markdown({
                      codeLanguages: languages.map((candidate) =>
                        candidate.name === "PHP" ? fencedPhpLanguage : candidate,
                      ),
                      completeHTMLTags: false,
                    }),
                  )
                : description
                  ? await description.load()
                  : []
          if (isCurrent) view.dispatch({ effects: languageConfiguration.reconfigure(support) })
        })
        .catch(() => {
          /* No colours, but you can still write. */
        })
    }, 250)
    return () => {
      isCurrent = false
      window.clearTimeout(timer)
    }
  }, [value, languageConfiguration])

  return (
    <div className={cn("relative min-h-0 min-w-0", className)}>
      <div ref={hostElement} className="absolute inset-0" />
    </div>
  )
}
