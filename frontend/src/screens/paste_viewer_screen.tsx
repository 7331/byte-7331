import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  MoreHorizontal,
  Code2,
  Eye,
  Link,
  Lock,
  Flame,
  Pencil,
  Trash2,
} from "lucide-react"
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { vibrateBriefly } from "@/lib/haptic_feedback"
import { Button } from "@/components/buttons"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageContent, PageFrame, PageToolbar } from "@/components/page_toolbar"
import { countLines } from "@/lib/code_lines"
import { LockedPasteForm } from "@/components/locked_paste_form"
import { PasteComposer } from "@/components/paste_composer"
import { describeLanguage } from "@/lib/paste_languages"
import { PasteCodeView } from "@/components/paste_code_view"
import { useSiteNavigation } from "@/components/site_navigation"
import { useCurrentTimeEverySecond } from "@/hooks/use_current_time_every_second"
import { useDeletionConfirmation } from "@/hooks/use_deletion_confirmation"
import { useDocumentTitle } from "@/hooks/use_document_title"
import { tryCopyTextToClipboard } from "@/lib/clipboard_and_sharing"
import { describePasteExpiry } from "@/lib/display_formatting"
import {
  ApplicationApiFailure,
  describePasteFailure,
  forgetPasteEditKey,
  readPasteEditKey,
  requestApplicationApi,
  type PasteResponse,
} from "@/lib/paste_api"
import { decryptPasteText, derivePasswordKeys } from "@/lib/paste_encryption"

const PasteHighlightedText = lazy(async () => ({
  default: (await import("@/components/paste_highlighted_text")).PasteHighlightedText,
}))
// Longer texts show without colours, so the page stays quick.
const maximumHighlightedCharacterCount = 100_000
const MarkdownPreview = lazy(async () => ({ default: (await import("@/components/markdown_preview")).MarkdownPreview }))

function readFragmentValue(name: string): string {
  return new URLSearchParams(location.hash.slice(1)).get(name) || ""
}

function readSelectedLineNumber(): number | null {
  const lineMatch = /^#L(\d+)$/.exec(location.hash)
  return lineMatch ? Number(lineMatch[1]) : null
}

export function PasteViewerScreen({ initialPaste }: { initialPaste: PasteResponse }) {
  const { navigateToPath } = useSiteNavigation()
  const [paste, setPaste] = useState(initialPaste)
  const pasteId = paste.id
  useDocumentTitle(pasteId)
  const [decryptedContent, setDecryptedContent] = useState<{
    key: string
    pasteId: string
    content: string
    encrypted: PasteResponse["encrypted"]
  } | null>(null)
  const [failureText, setFailureText] = useState("")
  const [isOpening, setIsOpening] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [showRawText, setShowRawText] = useState(false)
  const [showMarkdownSource, setShowMarkdownSource] = useState(false)
  const [unlockKey, setUnlockKey] = useState(() => readFragmentValue("key"))
  const [selectedLineNumber, setSelectedLineNumber] = useState(readSelectedLineNumber)
  // A #L in the opening address scrolls its line into view as soon as the text view mounts with the text.
  const [lineScrollRequest, setLineScrollRequest] = useState(() => (readSelectedLineNumber() ? 1 : 0))
  const currentTime = useCurrentTimeEverySecond()
  const askForDeletionConfirmation = useDeletionConfirmation()
  const editKey = readPasteEditKey(pasteId)
  // Decrypted text only shows for the key and paste it came from, so changing the key in the address hides the old text
  // right away.
  const content = paste.encrypted
    ? decryptedContent?.key === unlockKey &&
      decryptedContent.pasteId === pasteId &&
      decryptedContent.encrypted === paste.encrypted
      ? decryptedContent.content
      : null
    : paste.content
  const lineCount = useMemo(() => (content === null ? 0 : countLines(content)), [content])
  // A #L past the end picks the last line.
  const shownSelectedLineNumber =
    selectedLineNumber && lineCount ? Math.min(Math.max(1, selectedLineNumber), lineCount) : null

  useEffect(() => {
    const readFragment = () => {
      // An encrypted paste's fragment holds its key; a line link only replaces the fragment of a plain one.
      setUnlockKey(readFragmentValue("key"))
      setSelectedLineNumber(readSelectedLineNumber())
      setLineScrollRequest((previousRequest) => previousRequest + 1)
    }
    window.addEventListener("hashchange", readFragment)
    return () => window.removeEventListener("hashchange", readFragment)
  }, [])

  useEffect(() => {
    let requestIsActive = true
    if (!paste.encrypted || !unlockKey) return
    const encrypted = paste.encrypted
    decryptPasteText(encrypted, { encodedKey: unlockKey })
      .then((plaintext) => {
        if (requestIsActive) {
          setFailureText("")
          setDecryptedContent({ key: unlockKey, pasteId, content: plaintext, encrypted })
        }
      })
      .catch((failure) => {
        if (requestIsActive) setFailureText(describePasteFailure(failure))
      })
    return () => {
      requestIsActive = false
    }
  }, [pasteId, paste.encrypted, unlockKey])

  // Which copy control just worked: its icon turns into a check for a moment.
  const [recentlyCopiedTarget, setRecentlyCopiedTarget] = useState<"text" | "link" | null>(null)
  const copiedCheckTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(copiedCheckTimer.current), [])
  async function copyText(
    text: string,
    { successText, copiedTarget }: { successText: string; copiedTarget: "text" | "link" },
  ) {
    if (await tryCopyTextToClipboard(text)) {
      vibrateBriefly()
      toast(successText)
      setRecentlyCopiedTarget(copiedTarget)
      window.clearTimeout(copiedCheckTimer.current)
      copiedCheckTimer.current = window.setTimeout(() => setRecentlyCopiedTarget(null), 1400)
    } else toast.error("The clipboard is unavailable. Select the text and copy it.")
  }
  async function deletePaste() {
    const deletionAccepted = await askForDeletionConfirmation({
      title: "Delete this link?",
      message: "Its links stop working right away. This can't be undone.",
    })
    if (!deletionAccepted) return
    try {
      await requestApplicationApi<boolean>(`/api/pastes/${pasteId}`, { method: "DELETE", editKey })
      forgetPasteEditKey(pasteId)
      toast("Link deleted.")
      navigateToPath("/")
    } catch (failure) {
      toast.error(describePasteFailure(failure))
    }
  }
  function downloadPaste() {
    if (content === null) return
    const objectUrl = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }))
    const anchor = document.createElement("a")
    anchor.href = objectUrl
    anchor.download = `${paste.title.trim() || pasteId}.txt`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
  function selectLine(lineNumber: number) {
    // An encrypted paste keeps its key in the fragment, so its lines are highlighted without a link.
    if (!paste.encrypted) history.replaceState(history.state, "", `${location.pathname}#L${lineNumber}`)
    setSelectedLineNumber(lineNumber)
  }
  function enterLinkKey(enteredKey: string) {
    setFailureText("")
    setUnlockKey(enteredKey)
    history.replaceState(history.state, "", `${location.pathname}#key=${encodeURIComponent(enteredKey)}`)
  }
  // The real open: this is the request that burns a burn paste, so a link preview never does.
  async function openPaste(password: string) {
    setFailureText("")
    setIsOpening(true)
    try {
      const passwordKeys = paste.password_salt
        ? await derivePasswordKeys(password, { existingSalt: paste.password_salt })
        : null
      if (paste.is_sealed)
        setPaste(
          await requestApplicationApi<PasteResponse>(`/api/pastes/${pasteId}/open`, {
            method: "POST",
            body: { open_key: passwordKeys?.openKey ?? null },
          }),
        )
      if (passwordKeys) setUnlockKey(passwordKeys.encryptionKey)
    } catch (failure) {
      const passwordIsWrong = failure instanceof ApplicationApiFailure && failure.status === 400
      setFailureText(passwordIsWrong ? "That's not the password." : describePasteFailure(failure))
    } finally {
      setIsOpening(false)
    }
  }

  if (isEditing && content !== null)
    return (
      <PasteComposer
        existingPaste={paste}
        initialContent={content}
        encryptionKey={unlockKey || undefined}
        onCancelEditing={() => setIsEditing(false)}
        onEditSaved={(savedPaste) => {
          setPaste(savedPaste)
          setIsEditing(false)
          toast("Saved.")
        }}
      />
    )

  const expiryText = describePasteExpiry(paste.expires_at, { currentTime })
  const textIsOnlyHere = paste.is_encrypted || paste.burns_after_opening
  const pasteTitle = paste.title.trim() || pasteId
  const wasBurned = paste.burns_after_opening && !paste.is_sealed && !paste.can_edit
  // Ghostbin's subtitle, after the title: the language and the expiry.
  const pasteSubtitle = (
    <span id="paste_facts" title={`Expires ${new Date(paste.expires_at).toLocaleString()}`}>
      {paste.burns_after_opening ? (
        <Flame aria-label="Burns after opening" size={11} strokeWidth={2.25} className="mr-1 mb-px inline" />
      ) : null}
      {paste.is_encrypted ? (
        <Lock aria-label="Encrypted" size={11} strokeWidth={2.25} className="mr-1 mb-px inline" />
      ) : null}
      {`${describeLanguage(paste.language)} · ${wasBurned ? "burned, only this tab still has it" : expiryText}`}
    </span>
  )

  if (content === null)
    return (
      <PageFrame toolbar={<PageToolbar title={pasteTitle} subtitle={pasteSubtitle} />}>
        <PageContent className="max-w-lg">
          {unlockKey && !paste.is_sealed && !failureText ? (
            <p className="text-dim">Decrypting…</p>
          ) : (
            <LockedPasteForm
              paste={paste}
              hasLinkKey={unlockKey !== ""}
              failureText={failureText}
              isOpening={isOpening}
              onEnterKey={enterLinkKey}
              onOpen={(password) => void openPaste(password)}
            />
          )}
        </PageContent>
      </PageFrame>
    )

  if (showRawText)
    return (
      <PageFrame
        fillsWindow
        toolbar={
          <PageToolbar
            title={pasteTitle}
            subtitle="Raw text"
            actions={
              <Button id="back_to_paste_button" icon={ArrowLeft} onClick={() => setShowRawText(false)}>
                Back
              </Button>
            }
          />
        }
      >
        <main className="min-h-0 flex-1 overflow-auto bg-page">
          <pre id="paste_raw_view" className="m-0 px-3 py-2 font-mono text-[13px] break-words whitespace-pre-wrap">
            {content}
          </pre>
        </main>
      </PageFrame>
    )

  return (
    <PageFrame
      fillsWindow
      toolbar={
        <PageToolbar
          title={pasteTitle}
          subtitle={pasteSubtitle}
          actions={
            <>
              {paste.language === "markdown" && content.length <= maximumHighlightedCharacterCount ? (
                <Button
                  id="toggle_markdown_source"
                  variant="plain"
                  icon={showMarkdownSource || shownSelectedLineNumber ? Eye : Code2}
                  onClick={() => {
                    if (shownSelectedLineNumber) {
                      setSelectedLineNumber(null)
                      if (!paste.encrypted) history.replaceState(history.state, "", location.pathname)
                      setShowMarkdownSource(false)
                    } else setShowMarkdownSource((previousValue) => !previousValue)
                  }}
                >
                  {showMarkdownSource || shownSelectedLineNumber ? "Preview" : "Source"}
                </Button>
              ) : null}
              {paste.can_edit ? (
                <Button id="edit_paste_button" variant="plain" icon={Pencil} onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="plain" icon={MoreHorizontal} aria-label="More actions" className="size-9 p-0" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    id="copy_text_button"
                    onSelect={() => void copyText(content, { successText: "Text copied.", copiedTarget: "text" })}
                  >
                    <Copy aria-hidden="true" />
                    Copy text
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    id="view_raw_button"
                    onSelect={() => (textIsOnlyHere ? setShowRawText(true) : location.assign(`/${pasteId}/raw`))}
                  >
                    <FileText aria-hidden="true" />
                    Raw
                  </DropdownMenuItem>
                  <DropdownMenuItem id="download_button" onSelect={downloadPaste}>
                    <Download aria-hidden="true" />
                    Download
                  </DropdownMenuItem>
                  {paste.can_edit ? (
                    <DropdownMenuItem
                      id="delete_paste_button"
                      className="text-danger"
                      onSelect={() => void deletePaste()}
                    >
                      <Trash2 aria-hidden="true" />
                      Delete
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
          primaryAction={
            <Button
              id="copy_link_button"
              data-success={recentlyCopiedTarget === "link"}
              variant="primary"
              icon={recentlyCopiedTarget === "link" ? Check : Link}
              onClick={() =>
                void copyText(location.href.replace(/#L\d+$/, ""), {
                  successText: "Link copied.",
                  copiedTarget: "link",
                })
              }
            >
              {recentlyCopiedTarget === "link" ? "Copied" : "Copy link"}
            </Button>
          }
        />
      }
    >
      <main className="min-h-0 flex-1 overflow-auto overscroll-contain bg-page">
        {failureText ? (
          <p role="alert" className="px-3 pt-2 text-danger">
            {failureText}
          </p>
        ) : null}
        {paste.language === "markdown" &&
        !showMarkdownSource &&
        !shownSelectedLineNumber &&
        content.length <= maximumHighlightedCharacterCount ? (
          <article id="paste_markdown_view" className="mx-auto max-w-3xl px-6 py-8 sm:px-10 sm:py-12">
            <Suspense fallback={<p className="text-dim">Loading…</p>}>
              <MarkdownPreview content={content} />
            </Suspense>
          </article>
        ) : (
          <PasteCodeView
            lineCount={lineCount}
            selectedLineNumber={shownSelectedLineNumber}
            lineScrollRequest={lineScrollRequest}
            onSelectLine={selectLine}
          >
            {content && paste.language !== "text" && content.length <= maximumHighlightedCharacterCount ? (
              <Suspense fallback={content}>
                <PasteHighlightedText content={content} language={paste.language} />
              </Suspense>
            ) : (
              content
            )}
          </PasteCodeView>
        )}
      </main>
    </PageFrame>
  )
}
