// An image that burns, /{id}#key=...: one tap takes it off the server, and it is decrypted here.
import { Flame, Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { Button, ButtonLink } from "@/components/buttons"
import { BytePortrait } from "@/components/byte_portrait"
import { PageContent, PageFrame, PageToolbar } from "@/components/page_toolbar"
import { useDocumentTitle } from "@/hooks/use_document_title"
import { describePasteFailure } from "@/lib/paste_api"
import { decryptImage, importImageKey } from "@/lib/paste_encryption"
import { openBurningImage } from "@/lib/server_upload"
import { wellClassName } from "@/lib/shared_class_names"
import { cn } from "@/lib/utils"

export function BurningImageScreen({ mediaId }: { mediaId: string }) {
  useDocumentTitle("Image")
  const [imageUrl, setImageUrl] = useState("")
  const [isOpening, setIsOpening] = useState(false)
  const [failureText, setFailureText] = useState("")
  useEffect(() => () => URL.revokeObjectURL(imageUrl), [imageUrl])

  async function openImage() {
    setIsOpening(true)
    setFailureText("")
    try {
      const encryptionKey = await importImageKey(new URLSearchParams(location.hash.slice(1)).get("key") ?? "")
      setImageUrl(URL.createObjectURL(await decryptImage(await openBurningImage(mediaId), { encryptionKey })))
    } catch (openingFailure) {
      setFailureText(describePasteFailure(openingFailure))
    } finally {
      setIsOpening(false)
    }
  }

  return (
    <PageFrame
      toolbar={
        <PageToolbar
          title="Image"
          primaryAction={
            <ButtonLink to="/" variant="primary" icon={Plus}>
              New link
            </ButtonLink>
          }
        />
      }
    >
      <PageContent>
        {imageUrl ? (
          <>
            <img
              id="burned_image"
              src={imageUrl}
              alt="The image from this link"
              className="mx-auto block max-h-[70dvh] max-w-full rounded-lg object-contain"
            />
            <p className="mt-4 text-center text-dim">It's gone from the server. Save it now if you need it.</p>
          </>
        ) : (
          <>
            <BytePortrait scale={2} className="mx-auto mb-4 block" />
            <section aria-labelledby="burning_image_title" className={cn(wellClassName, "flex flex-col gap-3")}>
              <h2 id="burning_image_title" className="flex items-center gap-2 text-[16px] font-medium text-white">
                <Flame aria-hidden="true" size={16} strokeWidth={2} />
                This image opens once
              </h2>
              <p className="text-dim">It's deleted as soon as you open it, so save it if you need it.</p>
              <Button
                id="open_image_button"
                variant="primary"
                icon={Flame}
                className="self-start"
                disabled={isOpening}
                onClick={() => void openImage()}
              >
                {isOpening ? "Opening…" : "Open once"}
              </Button>
              {failureText ? (
                <p id="open_image_failure" role="alert" className="text-danger">
                  {failureText}
                </p>
              ) : null}
            </section>
          </>
        )}
      </PageContent>
    </PageFrame>
  )
}
