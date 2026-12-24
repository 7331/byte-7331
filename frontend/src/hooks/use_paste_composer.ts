// A paste's text and settings while it is written or edited, shared by the home card (screens/home_screen.tsx) and the
// edit page (components/paste_composer.tsx), with a new paste's draft kept in sessionStorage.
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { useSiteNavigation } from "@/components/site_navigation"
import { joinComposerText, readComposerDraft, writeComposerDraft, type ComposerDraft } from "@/lib/composer_draft"
import { vibrateBriefly } from "@/lib/haptic_feedback"
import {
  describePasteFailure,
  pasteContentMaximumLength,
  readPasteEditKey,
  rememberPasteEditKey,
  requestApplicationApi,
  type CreatedPaste,
  type PasteResponse,
} from "@/lib/paste_api"
import { derivePasswordKeys, encryptPasteText } from "@/lib/paste_encryption"

export const expiryChoices = [
  { seconds: "86400", label: "1 day" },
  { seconds: "604800", label: "7 days" },
  { seconds: "2592000", label: "30 days" },
  { seconds: "31536000", label: "1 year" },
]
const defaultExpirySeconds = "604800"
export const keepExpiry = "keep"
export const titleMaximumLength = 200
const draftSaveDelayMilliseconds = 400

export function usePasteComposer({
  existingPaste,
  initialContent = "",
  encryptionKey,
  onTextInsertionChange,
  onEditSaved,
}: {
  existingPaste?: PasteResponse
  initialContent?: string
  encryptionKey?: string
  // Handed a function while the composer is on screen that adds text (a dropped text file) after what is there.
  onTextInsertionChange?(insertText: ((insertedText: string) => void) | null): void
  onEditSaved?(savedPaste: PasteResponse): void
}) {
  const { navigateToPath } = useSiteNavigation()
  const isNewPaste = !existingPaste
  const [initialDraft] = useState(() => (isNewPaste ? readComposerDraft() : null))
  const [content, setContent] = useState(initialDraft?.content ?? initialContent)
  const [expirySeconds, setExpirySeconds] = useState(
    initialDraft?.expirySeconds ?? (isNewPaste ? defaultExpirySeconds : keepExpiry),
  )
  const [title, setTitle] = useState(initialDraft?.title ?? existingPaste?.title ?? "")
  const [isEncrypted, setIsEncrypted] = useState(initialDraft?.isEncrypted ?? existingPaste?.is_encrypted ?? false)
  const [burnsAfterOpening, setBurnsAfterOpening] = useState(
    initialDraft?.burnsAfterOpening ?? existingPaste?.burns_after_opening ?? false,
  )
  const [password, setPassword] = useState("")
  // The server can't wipe burned text from its disk, so it only ever gets it encrypted.
  const linkCarriesKey = !password && (isEncrypted || burnsAfterOpening)
  const [isSaving, setIsSaving] = useState(false)
  const contentIsTooLong = content.length >= pasteContentMaximumLength
  const chosenExpiryLabel = expiryChoices.find((expiryChoice) => expiryChoice.seconds === expirySeconds)?.label

  // The new paste's draft, written a moment after typing stops and once more on the way out. The password stays out.
  const latestDraft = useRef<ComposerDraft | null>(null)
  useEffect(() => {
    if (!isNewPaste) return
    latestDraft.current = { content, title, expirySeconds, isEncrypted, burnsAfterOpening }
    const saveTimer = window.setTimeout(() => writeComposerDraft(latestDraft.current), draftSaveDelayMilliseconds)
    return () => window.clearTimeout(saveTimer)
  }, [isNewPaste, content, title, expirySeconds, isEncrypted, burnsAfterOpening])
  useEffect(() => {
    if (!isNewPaste) return
    const flushDraft = () => writeComposerDraft(latestDraft.current)
    window.addEventListener("pagehide", flushDraft)
    return () => {
      window.removeEventListener("pagehide", flushDraft)
      flushDraft()
    }
  }, [isNewPaste])

  useEffect(() => {
    if (!onTextInsertionChange) return
    onTextInsertionChange((insertedText) =>
      setContent((currentContent) => joinComposerText(currentContent, { appendedText: insertedText })),
    )
    return () => {
      onTextInsertionChange(null)
    }
  }, [onTextInsertionChange])

  // Detect on save, never while typing. A title-only edit keeps the saved format.
  async function detectLanguage(): Promise<string> {
    if (existingPaste && content === initialContent) return existingPaste.language
    return import("@/lib/automatic_text_format")
      .then(({ detectTextFormat }) => detectTextFormat(content))
      .catch(() => "markdown")
  }

  async function createPaste() {
    const passwordKeys = password ? await derivePasswordKeys(password) : null
    const encryption =
      passwordKeys || linkCarriesKey
        ? await encryptPasteText(content, { existingKey: passwordKeys?.encryptionKey })
        : null
    const created = await requestApplicationApi<CreatedPaste>("/api/pastes", {
      method: "POST",
      body: {
        title: title.trim(),
        language: await detectLanguage(),
        content: encryption ? null : content,
        encrypted: encryption?.encrypted ?? null,
        password: passwordKeys ? { salt: passwordKeys.salt, open_key: passwordKeys.openKey } : null,
        burns_after_opening: burnsAfterOpening,
        expires_in_seconds: Number(expirySeconds),
      },
    })
    try {
      rememberPasteEditKey(created.paste.id, { editKey: created.edit_key })
    } catch (failure) {
      toast.warning(describePasteFailure(failure))
    }
    vibrateBriefly()
    latestDraft.current = null
    writeComposerDraft(null)
    // A password is shared separately, so its key never goes in the link.
    navigateToPath(`/${created.paste.id}${encryption && !passwordKeys ? `#key=${encryption.key}` : ""}`)
  }

  async function updatePaste(paste: PasteResponse) {
    const encryption = paste.is_encrypted ? await encryptPasteText(content, { existingKey: encryptionKey }) : null
    const savedPaste = await requestApplicationApi<PasteResponse>(`/api/pastes/${paste.id}`, {
      method: "PATCH",
      body: {
        title: title.trim(),
        language: await detectLanguage(),
        content: encryption ? null : content,
        encrypted: encryption?.encrypted ?? null,
        expires_in_seconds: expirySeconds === keepExpiry ? null : Number(expirySeconds),
      },
      editKey: readPasteEditKey(paste.id),
    })
    vibrateBriefly()
    onEditSaved?.(savedPaste)
  }

  async function savePaste() {
    if (isSaving || !content.trim()) return
    setIsSaving(true)
    try {
      if (existingPaste) await updatePaste(existingPaste)
      else await createPaste()
    } catch (failure) {
      toast.error(describePasteFailure(failure))
    } finally {
      setIsSaving(false)
    }
  }

  return {
    isNewPaste,
    content,
    setContent,
    title,
    setTitle,
    expirySeconds,
    setExpirySeconds,
    chosenExpiryLabel,
    isEncrypted,
    linkCarriesKey,
    toggleEncryption: () => setIsEncrypted((wasEncrypted) => !wasEncrypted),
    burnsAfterOpening,
    toggleBurnAfterOpening: () => setBurnsAfterOpening((burnedBefore) => !burnedBefore),
    password,
    setPassword,
    contentIsTooLong,
    isSaving,
    savePaste,
  }
}

export type PasteComposerState = ReturnType<typeof usePasteComposer>
