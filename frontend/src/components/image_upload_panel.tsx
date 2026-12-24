// A picked image: choose how long it lasts and upload it, then copy, share or delete its link.
import { ArrowLeft, Check, Copy, Flame, PenLine, Plus, Share2, Trash2, Upload, X } from "lucide-react"
import { useEffect, useState } from "react"

import { Button } from "@/components/buttons"
import { ImageLifetimeChoice } from "@/components/image_lifetime_choice"
import { useCurrentTimeEverySecond } from "@/hooks/use_current_time_every_second"
import type { UploadFlow } from "@/hooks/use_upload_flow"
import { buildAbsoluteUrl, describeShelfItemExpiry } from "@/hooks/use_upload_shelf"
import { canOpenShareSheet } from "@/lib/clipboard_and_sharing"
import { formatByteCount } from "@/lib/display_formatting"
import { chosenButtonClassName } from "@/lib/shared_class_names"
import { cn } from "@/lib/utils"

export function ImageUploadPanel({
  uploadFlow,
  shortcutsAreEnabled,
  selectedLifetimeSeconds,
  onSelectLifetime,
  onOpenEditor,
  onDeleteResult,
}: {
  uploadFlow: UploadFlow
  shortcutsAreEnabled: boolean
  selectedLifetimeSeconds: number
  onSelectLifetime(lifetimeSeconds: number): void
  onOpenEditor(): void
  onDeleteResult(): void
}) {
  const {
    uploadFlowStage,
    pendingUpload,
    pendingImageDimensions,
    uploadFlowNote,
    uploadProgressPercent,
    uploadedShelfItem,
    resultCopyStateText,
  } = uploadFlow
  // False while a custom lifetime is out of range: the link can't be made until it is fixed.
  const [customLifetimeIsValid, setCustomLifetimeIsValid] = useState(true)
  const { uploadPendingFile } = uploadFlow
  useEffect(() => {
    if (uploadFlowStage !== "selected" || !shortcutsAreEnabled || !customLifetimeIsValid) return
    function uploadOnControlEnter(keyEvent: KeyboardEvent) {
      if (keyEvent.defaultPrevented || (keyEvent.target as Element | null)?.closest?.('[role="dialog"]')) return
      if (keyEvent.key === "Enter" && (keyEvent.ctrlKey || keyEvent.metaKey)) {
        keyEvent.preventDefault()
        void uploadPendingFile()
      }
    }
    document.addEventListener("keydown", uploadOnControlEnter)
    return () => document.removeEventListener("keydown", uploadOnControlEnter)
  }, [uploadFlowStage, shortcutsAreEnabled, customLifetimeIsValid, uploadPendingFile])
  const currentTime = useCurrentTimeEverySecond()
  if (!uploadFlowStage || !pendingUpload) return null
  const failedBefore = uploadFlowNote?.tone === "error"
  const resultLinkUrl = uploadedShelfItem ? buildAbsoluteUrl(uploadedShelfItem.url) : ""
  const imageName = pendingUpload.originalFile.name || "Pasted image"
  const imageFacts = [
    pendingImageDimensions ? `${pendingImageDimensions.width}×${pendingImageDimensions.height}` : null,
    formatByteCount(pendingUpload.byteCount),
  ].filter(Boolean)

  const imageFactsText = imageFacts.join(" · ")
  return (
    <>
      <div className="flex min-h-64 justify-center border-b border-border bg-background/30 p-5 sm:p-8">
        <img
          id="upload_flow_image"
          src={pendingUpload.previewUrl}
          alt={imageName}
          className={cn(
            "block max-h-[48dvh] min-h-24 max-w-full min-w-24 rounded-lg object-contain transition-opacity duration-200",
            uploadFlowStage === "progress" && "opacity-60",
          )}
        />
      </div>
      <div id="image_upload_panel" className="flex flex-col gap-4 px-5 pt-4 pb-6 sm:px-7">
        {uploadFlowStage === "result" && uploadedShelfItem ? (
          <>
            <h2 id="result_title" className="text-[15px] font-semibold text-white">
              <span className="text-[12.5px] font-normal text-dim">
                {describeShelfItemExpiry(uploadedShelfItem, { currentTime })}
              </span>
            </h2>
            <div className="flex items-stretch gap-2">
              <a
                id="result_link_text"
                href={resultLinkUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 flex-1 items-center truncate rounded-[4px] bg-muted px-3 font-mono text-[13px] text-ink hover:underline"
              >
                {resultLinkUrl}
              </a>
              <Button
                id="copy_result_button"
                data-success={Boolean(resultCopyStateText)}
                variant="primary"
                icon={resultCopyStateText ? Check : Copy}
                className="h-10"
                onClick={() => void uploadFlow.copyResultLink()}
              >
                {resultCopyStateText ? "Copied" : "Copy"}
              </Button>
            </div>
            <p id="result_copy_state" aria-live="polite" className="sr-only">
              {resultCopyStateText}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button id="new_upload_button" icon={Plus} onClick={uploadFlow.resetImageUpload}>
                Upload another
              </Button>
              {canOpenShareSheet() ? (
                <Button id="share_result_button" icon={Share2} onClick={() => void uploadFlow.shareResultLink()}>
                  Share
                </Button>
              ) : null}
              <Button
                id="delete_result_button"
                variant="danger"
                icon={Trash2}
                className="ml-auto"
                onClick={onDeleteResult}
              >
                Delete
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="flex min-w-0 items-baseline gap-2">
              <span id="selected_name" className="truncate text-[15px] font-semibold text-white">
                {imageName}
              </span>
              <span className="shrink-0 text-[12.5px] text-dim">{imageFactsText}</span>
            </p>
            {uploadFlowStage === "progress" ? (
              <div className="flex flex-col gap-2">
                <div
                  role="progressbar"
                  aria-label="Upload progress"
                  aria-valuenow={uploadProgressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full bg-primary transition-[width] duration-200 ease-out"
                    style={{ width: `${uploadProgressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span id="upload_progress_text" className="text-[12.5px] text-dim tabular-nums">
                    Uploading… {uploadProgressPercent}%
                  </span>
                  <Button id="cancel_upload_button" icon={X} onClick={uploadFlow.cancelRunningUpload}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ImageLifetimeChoice
                    selectedLifetimeSeconds={selectedLifetimeSeconds}
                    onSelectLifetime={onSelectLifetime}
                    onCustomLifetimeValidityChange={setCustomLifetimeIsValid}
                  />
                  <Button
                    id="image_burn_button"
                    icon={Flame}
                    aria-pressed={uploadFlow.burnsAfterOpening}
                    className={uploadFlow.burnsAfterOpening ? chosenButtonClassName : undefined}
                    onClick={uploadFlow.toggleBurnAfterOpening}
                  >
                    Burn after opening
                  </Button>
                  {pendingUpload.canEdit ? (
                    <Button id="edit_selected_button" icon={PenLine} onClick={onOpenEditor}>
                      Edit image
                    </Button>
                  ) : null}
                </div>
                <p
                  id="selected_note"
                  role={failedBefore ? "alert" : undefined}
                  className={cn("text-[12.5px]", failedBefore ? "text-danger" : "text-dim")}
                >
                  {uploadFlowNote?.text}
                </p>
                <div className="flex gap-2">
                  <Button
                    id="back_to_text_button"
                    icon={ArrowLeft}
                    className="h-10"
                    onClick={uploadFlow.resetImageUpload}
                  >
                    Choose another
                  </Button>
                  <Button
                    id="upload_selected_button"
                    variant="primary"
                    icon={Upload}
                    className="h-11 flex-1 justify-center text-sm sm:ml-auto sm:max-w-44"
                    disabled={!customLifetimeIsValid}
                    onClick={() => void uploadFlow.uploadPendingFile()}
                  >
                    {failedBefore ? "Try again" : "Upload"}
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </>
  )
}
