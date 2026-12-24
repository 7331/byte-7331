// The home page: write a text or pick an image. Switching between the two loses neither.
import { FileText, ImageDown, ImagePlus, ArrowUp, LoaderCircle } from "lucide-react"
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { BytePortrait } from "@/components/byte_portrait"
import { vibrateBriefly } from "@/lib/haptic_feedback"
import { Button } from "@/components/buttons"
import { PageFrame, PageToolbar } from "@/components/page_toolbar"
import { TextEditor } from "@/components/text_editor"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ImageUploadPanel } from "@/components/image_upload_panel"
import { PasteComposerSettings, PasteComposerNotes } from "@/components/paste_composer_controls"
import { useDeletionConfirmation } from "@/hooks/use_deletion_confirmation"
import { useDocumentTitle } from "@/hooks/use_document_title"
import { useIncomingFiles } from "@/hooks/use_incoming_files"
import { useMediaQuery } from "@/hooks/use_media_query"
import { usePasteComposer } from "@/hooks/use_paste_composer"
import { useStoredImageLifetime } from "@/hooks/use_stored_image_lifetime"
import { useUploadFlow } from "@/hooks/use_upload_flow"
import { useUploadShelf } from "@/hooks/use_upload_shelf"
import { canReadClipboardItems, readImageFileFromClipboard } from "@/lib/clipboard_and_sharing"
import { acceptedImageTypes } from "@/lib/media_upload_types"
import { describePasteFailure } from "@/lib/paste_api"
import { deleteFromServer } from "@/lib/server_upload"

// Loads after the screen has painted (https://react.dev/reference/react/lazy).
const MarkerImageEditorOverlay = lazy(async () => ({
  default: (await import("@/components/marker_image_editor_overlay")).MarkerImageEditorOverlay,
}))

export function HomeScreen() {
  useDocumentTitle(null)
  const [selectedLifetimeSeconds, selectLifetime] = useStoredImageLifetime()
  const [editorIsOpen, setEditorIsOpen] = useState(false)
  const [sharingMode, setSharingMode] = useState<"text" | "image">("text")
  const previousSharingMode = useRef(sharingMode)
  useEffect(() => {
    if (previousSharingMode.current === sharingMode) return
    previousSharingMode.current = sharingMode
    vibrateBriefly()
  }, [sharingMode])
  const composerTextInsertion = useRef<((insertedText: string) => void) | null>(null)
  const rememberComposerTextInsertion = useCallback((insertText: ((insertedText: string) => void) | null) => {
    composerTextInsertion.current = insertText
  }, [])
  // The text lives here, so it stays put while an image is picked and uploaded.
  const composer = usePasteComposer({ onTextInsertionChange: rememberComposerTextInsertion })
  const filePickerElement = useRef<HTMLInputElement>(null)
  const pointerIsCoarse = useMediaQuery("(pointer: coarse)")
  const askForDeletionConfirmation = useDeletionConfirmation()
  const { addShelfItem, removeShelfItem } = useUploadShelf()
  const uploadFlow = useUploadFlow({ selectedLifetimeSeconds, addShelfItem })
  const { uploadFlowStage, acceptPickedImage, resetImageUpload } = uploadFlow

  async function selectImage(imageFile: File) {
    setSharingMode("image")
    await acceptPickedImage(imageFile)
  }

  const { dragCoverIsShown } = useIncomingFiles({
    onImageFile: (imageFile) => void selectImage(imageFile),
    // A dropped text file opens Text without throwing away a selected image.
    onTextFile: (fileText) => {
      if (uploadFlowStage === "progress") {
        toast("Finish or cancel the image upload first.")
        return
      }
      composerTextInsertion.current?.(fileText)
      setSharingMode("text")
    },
  })

  function openFilePicker() {
    if (!filePickerElement.current) return
    filePickerElement.current.value = ""
    filePickerElement.current.click()
  }

  async function pasteImageFromClipboard() {
    const clipboardImageFile = await readImageFileFromClipboard()
    if (clipboardImageFile) await selectImage(clipboardImageFile)
    else toast("No image on the clipboard.")
  }

  async function deleteUploadedResult() {
    const uploadedShelfItem = uploadFlow.uploadedShelfItem
    if (!uploadedShelfItem) return
    const deletionAccepted = await askForDeletionConfirmation({
      title: "Delete this upload?",
      message: "Anyone with the link loses it right away.",
    })
    if (!deletionAccepted) return
    try {
      await deleteFromServer(uploadedShelfItem.id, { editKey: uploadedShelfItem.editKey })
      removeShelfItem(uploadedShelfItem)
      resetImageUpload()
      toast("Upload deleted.")
    } catch (deletionFailure) {
      toast.error(describePasteFailure(deletionFailure))
    }
  }

  const imageModeIsShown = Boolean(uploadFlowStage && uploadFlow.pendingUpload)

  return (
    <div className="flex min-h-dvh flex-col">
      <input
        ref={filePickerElement}
        id="file_picker_input"
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        accept={acceptedImageTypes}
        onChange={(changeEvent) => {
          const pickedFile = changeEvent.target.files?.[0]
          if (pickedFile) void selectImage(pickedFile)
        }}
      />
      <Tabs className="gap-0" value={sharingMode} onValueChange={(value) => setSharingMode(value as "text" | "image")}>
        <PageFrame
          fillsWindow
          toolbar={
            <PageToolbar
              showHomeButton={false}
              title={
                <TabsList aria-label="What are you sharing?">
                  <TabsTrigger
                    id="text_mode_tab"
                    aria-controls="text_sharing_panel"
                    value="text"
                    className="max-[380px]:px-2"
                    disabled={uploadFlowStage === "progress" || composer.isSaving}
                  >
                    <FileText aria-hidden="true" className="max-[380px]:hidden" />
                    Text
                  </TabsTrigger>
                  <TabsTrigger
                    id="image_mode_tab"
                    aria-controls="image_sharing_panel"
                    value="image"
                    className="max-[380px]:px-2"
                    disabled={uploadFlowStage === "progress" || composer.isSaving}
                  >
                    <ImagePlus aria-hidden="true" className="max-[380px]:hidden" />
                    Image
                  </TabsTrigger>
                </TabsList>
              }
              inlineAction={
                sharingMode === "text" ? (
                  <Button
                    id="create_paste_button"
                    type="submit"
                    form="paste_editor_form"
                    variant="primary"
                    icon={composer.isSaving ? LoaderCircle : ArrowUp}
                    aria-label={composer.isSaving ? "Saving" : "Save"}
                    title="Save (Ctrl/⌘ Enter)"
                    className="size-9 shrink-0 p-0"
                    disabled={composer.isSaving || !composer.content.trim()}
                  />
                ) : null
              }
            />
          }
        >
          <h1 className="sr-only">New link</h1>
          <TabsContent
            id="text_sharing_panel"
            aria-labelledby="text_mode_tab"
            value="text"
            forceMount
            className="sharing-panel flex min-h-0 flex-col data-[state=inactive]:hidden"
          >
            <form
              id="paste_editor_form"
              aria-label="New link"
              className="relative flex min-h-0 flex-1 flex-col"
              onSubmit={(event) => {
                event.preventDefault()
                void composer.savePaste()
              }}
            >
              <TextEditor composer={composer} autoFocus={!pointerIsCoarse} />
              {composer.content ? null : <BytePortrait scale={1} className="absolute right-4 bottom-14" />}
              <div className="editor-settings flex shrink-0 items-center gap-3 px-3 pb-3 empty:hidden">
                <PasteComposerSettings composer={composer} />
                <PasteComposerNotes composer={composer} className="text-xs text-dim" />
              </div>
            </form>
          </TabsContent>
          <TabsContent
            id="image_sharing_panel"
            aria-labelledby="image_mode_tab"
            value="image"
            forceMount
            className="sharing-panel min-h-0 overflow-auto data-[state=inactive]:hidden"
          >
            {imageModeIsShown ? (
              <ImageUploadPanel
                uploadFlow={uploadFlow}
                shortcutsAreEnabled={sharingMode === "image" && !editorIsOpen}
                selectedLifetimeSeconds={selectedLifetimeSeconds}
                onSelectLifetime={selectLifetime}
                onOpenEditor={() => setEditorIsOpen(true)}
                onDeleteResult={() => void deleteUploadedResult()}
              />
            ) : (
              <ImagePickerSection onChoosePhoto={openFilePicker} onPasteImage={() => void pasteImageFromClipboard()} />
            )}
          </TabsContent>
        </PageFrame>
      </Tabs>

      <Suspense fallback={null}>
        {editorIsOpen && uploadFlow.pendingUpload ? (
          <MarkerImageEditorOverlay
            pendingUpload={uploadFlow.pendingUpload}
            onCancelEditing={() => {
              setEditorIsOpen(false)
              uploadFlow.showSelectedStage()
            }}
            onFinishEditing={(renderedBlob) => {
              setEditorIsOpen(false)
              uploadFlow.applyEditedImage(renderedBlob)
            }}
            onEditorUnavailable={() => {
              setEditorIsOpen(false)
              uploadFlow.showSelectedStage("the editor didn't load; the image is unchanged", { tone: "error" })
            }}
          />
        ) : null}
      </Suspense>

      {dragCoverIsShown ? (
        <div
          id="drag_cover"
          className="animate-fade-in pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/60"
        >
          <div className="flex flex-col items-center gap-3 rounded-[6px] border-2 border-dashed border-accent bg-toolbar px-12 py-10 text-ink">
            <ImageDown aria-hidden="true" size={32} strokeWidth={1.75} className="text-ink" />
            <span>Drop an image to upload it, or a text file to paste it</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ImagePickerSection({ onChoosePhoto, onPasteImage }: { onChoosePhoto(): void; onPasteImage(): void }) {
  return (
    <div id="image_picker_section" className="flex h-full min-h-80 flex-col p-4 sm:p-6">
      <div className="flex min-h-72 flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
        <div className="mb-4 grid size-12 place-items-center rounded-xl bg-muted text-dim">
          <ImagePlus size={25} aria-hidden="true" />
        </div>
        <h3 className="text-base font-medium text-white">Drop an image here</h3>
        <p className="mt-2 text-xs leading-relaxed text-dim">PNG, JPG, GIF or WebP · up to 25 MB</p>
        <Button
          id="choose_photo_button"
          variant="primary"
          className="mt-6 h-11 rounded-lg px-6 text-sm"
          onClick={onChoosePhoto}
        >
          Choose image
        </Button>
        {canReadClipboardItems() ? (
          <Button
            variant="plain"
            id="paste_image_button"
            type="button"
            onClick={onPasteImage}
            className="mt-2 min-h-11 cursor-pointer px-4 text-sm text-dim underline-offset-4 hover:text-white hover:underline"
          >
            Paste from clipboard
          </Button>
        ) : null}
      </div>
    </div>
  )
}
