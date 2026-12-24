// The home composer's unsaved paste, kept in sessionStorage so this tab can leave and come back (or switch to an
// image and back) without losing it. Gone when the tab closes, and dropped once the paste is saved.
import { pasteContentMaximumLength } from "@/lib/paste_api"

const draftStorageKey = "paste.draft"

export interface ComposerDraft {
  content: string
  title: string
  expirySeconds: string
  isEncrypted: boolean
  burnsAfterOpening: boolean
}

export function readComposerDraft(): ComposerDraft | null {
  try {
    return JSON.parse(sessionStorage.getItem(draftStorageKey) ?? "null") as ComposerDraft | null
  } catch {
    return null
  }
}

export function writeComposerDraft(composerDraft: ComposerDraft | null): void {
  try {
    if (composerDraft?.content) sessionStorage.setItem(draftStorageKey, JSON.stringify(composerDraft))
    else sessionStorage.removeItem(draftStorageKey)
  } catch {
    // Too big for sessionStorage (a few megabytes): no draft rather than an older one.
    try {
      sessionStorage.removeItem(draftStorageKey)
    } catch {
      // No sessionStorage at all.
    }
  }
}

// Appended text goes on a line of its own, and the whole stays within the server's limit.
export function joinComposerText(currentContent: string, { appendedText }: { appendedText: string }): string {
  return (currentContent.trim() ? `${currentContent}\n${appendedText}` : appendedText).slice(
    0,
    pasteContentMaximumLength,
  )
}
