// Editing a saved paste: the same editor and settings as a new one, plus its title.
import { Save, X } from "lucide-react"

import { Button } from "@/components/buttons"
import { Input } from "@/components/ui/input"
import { TextEditor } from "@/components/text_editor"
import { PageFrame, PageToolbar } from "@/components/page_toolbar"
import { PasteComposerSettings, PasteComposerNotes } from "@/components/paste_composer_controls"
import { titleMaximumLength, usePasteComposer } from "@/hooks/use_paste_composer"
import type { PasteResponse } from "@/lib/paste_api"

export function PasteComposer({
  existingPaste,
  initialContent,
  encryptionKey,
  onCancelEditing,
  onEditSaved,
}: {
  existingPaste: PasteResponse
  initialContent: string
  encryptionKey?: string
  onCancelEditing(): void
  onEditSaved(savedPaste: PasteResponse): void
}) {
  const composer = usePasteComposer({ existingPaste, initialContent, encryptionKey, onEditSaved })
  return (
    <form
      id="paste_editor_form"
      aria-label="Edit text"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault()
        void composer.savePaste()
      }}
    >
      <PageFrame
        fillsWindow
        toolbar={
          <PageToolbar
            title={
              <Input
                id="paste_title_input"
                aria-label="Title"
                value={composer.title}
                onChange={(changeEvent) => composer.setTitle(changeEvent.target.value)}
                placeholder={existingPaste.id}
                maxLength={titleMaximumLength}
                autoComplete="off"
                className="min-w-0 border-transparent bg-transparent font-medium shadow-none"
              />
            }
            actions={
              <>
                <Button id="cancel_edit_button" icon={X} onClick={onCancelEditing}>
                  Cancel
                </Button>
                <PasteComposerSettings composer={composer} />
              </>
            }
            primaryAction={
              <Button
                id="create_paste_button"
                type="submit"
                variant="primary"
                icon={Save}
                disabled={composer.isSaving || !composer.content.trim()}
              >
                {composer.isSaving ? "Saving…" : "Save"}
              </Button>
            }
          />
        }
      >
        <PasteComposerNotes
          composer={composer}
          className="shrink-0 border-b border-black/40 bg-well px-3 py-1.5 text-[12.5px]"
        />
        <TextEditor composer={composer} autoFocus />
      </PageFrame>
    </form>
  )
}
