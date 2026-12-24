// Where you write. Code gets its colours as you type; Markdown is shown formatted once it's saved.
import { lazy, Suspense } from "react"
import type { PasteComposerState } from "@/hooks/use_paste_composer"
import { pasteContentMaximumLength } from "@/lib/paste_api"

const SourceCodeEditor = lazy(async () => ({
  default: (await import("@/components/source_code_editor")).SourceCodeEditor,
}))

export function TextEditor({ composer, autoFocus = false }: { composer: PasteComposerState; autoFocus?: boolean }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense fallback={<p className="px-4 py-5 text-dim">Loading editor…</p>}>
        <SourceCodeEditor
          id="paste_content_input"
          value={composer.content}
          onValueChange={composer.setContent}
          onSaveShortcut={() => void composer.savePaste()}
          maximumLength={pasteContentMaximumLength}
          autoFocus={autoFocus}
          className="flex-1"
        />
      </Suspense>
    </div>
  )
}
