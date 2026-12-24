// Copying a link, reading an image off the clipboard, and opening the system share sheet.

// Throws when the browser refuses; plain http (local testing) falls back to a hidden textarea and execCommand.
async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  const temporaryTextarea = document.createElement("textarea")
  temporaryTextarea.value = text
  temporaryTextarea.setAttribute("readonly", "")
  temporaryTextarea.style.position = "fixed"
  temporaryTextarea.style.opacity = "0"
  document.body.appendChild(temporaryTextarea)
  temporaryTextarea.select()
  const copied = document.execCommand("copy")
  temporaryTextarea.remove()
  if (!copied) throw new Error("copy refused")
}

export async function tryCopyTextToClipboard(text: string): Promise<boolean> {
  try {
    await copyTextToClipboard(text)
    return true
  } catch {
    return false
  }
}

// Phones have no ctrl+v into the card, so `[paste image]` reads the clipboard on its tap (a user gesture, which
// Safari requires) where the browser can (https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/read).
export const canReadClipboardItems = (): boolean => typeof navigator.clipboard?.read === "function"

// The clipboard's first image as a file, or null when it holds none or the browser refuses (permission denied).
export async function readImageFileFromClipboard(): Promise<File | null> {
  try {
    for (const clipboardItem of await navigator.clipboard.read()) {
      const imageType = clipboardItem.types.find((itemType) => itemType.startsWith("image/"))
      if (!imageType) continue
      const imageBlob = await clipboardItem.getType(imageType)
      return new File([imageBlob], `clipboard.${imageType.slice("image/".length)}`, { type: imageType })
    }
  } catch {
    return null
  }
  return null
}

export const canOpenShareSheet = (): boolean => typeof navigator.share === "function"

// Resolves "shared", "cancelled" (the visitor closed the sheet) or "failed".
export async function shareLinkWithShareSheet(linkUrl: string): Promise<"shared" | "cancelled" | "failed"> {
  try {
    await navigator.share({ url: linkUrl })
    return "shared"
  } catch (shareError) {
    return (shareError as DOMException).name === "AbortError" ? "cancelled" : "failed"
  }
}
