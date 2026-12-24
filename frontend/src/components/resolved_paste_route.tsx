// Every path but the home page is a paste, /{id}; an id the server doesn't know gets the plain not-found page.
import { Plus } from "lucide-react"
import { useEffect, useState } from "react"

import { ButtonLink } from "@/components/buttons"
import { PageContent, PageFrame, PageToolbar } from "@/components/page_toolbar"
import { useSiteNavigation } from "@/components/site_navigation"
import { useDocumentTitle } from "@/hooks/use_document_title"
import {
  ApplicationApiFailure,
  describePasteFailure,
  readPasteEditKey,
  requestApplicationApi,
  type PasteResponse,
} from "@/lib/paste_api"
import { PasteViewerScreen } from "@/screens/paste_viewer_screen"

interface PasteResolution {
  path: string
  paste?: PasteResponse
  // Set when there is no paste to show: true for a plain 404, else what went wrong.
  isNotFound?: boolean
  failureText?: string
}

export function ResolvedPasteRoute() {
  const { currentPath } = useSiteNavigation()
  // Taken from location.pathname, so already URL-encoded; a deeper path resolves to nothing.
  const pasteId = currentPath.slice(1)
  const [pasteResolution, setPasteResolution] = useState<PasteResolution | null>(null)

  useEffect(() => {
    let requestIsActive = true
    requestApplicationApi<PasteResponse>(`/api/pastes/${pasteId}`, { editKey: readPasteEditKey(pasteId) })
      .then((paste) => {
        if (requestIsActive) setPasteResolution({ path: currentPath, paste })
      })
      .catch((requestFailure) => {
        if (!requestIsActive) return
        const isNotFound = requestFailure instanceof ApplicationApiFailure && requestFailure.status === 404
        setPasteResolution({
          path: currentPath,
          isNotFound,
          failureText: isNotFound ? undefined : describePasteFailure(requestFailure),
        })
      })
    return () => {
      requestIsActive = false
    }
  }, [currentPath, pasteId])

  const currentResolution = pasteResolution?.path === currentPath ? pasteResolution : null
  if (currentResolution?.paste) return <PasteViewerScreen key={pasteId} initialPaste={currentResolution.paste} />
  return <UnresolvedPasteScreen pasteId={pasteId} resolution={currentResolution} />
}

function UnresolvedPasteScreen({ pasteId, resolution }: { pasteId: string; resolution: PasteResolution | null }) {
  const shownId = decodeURIComponent(pasteId)
  useDocumentTitle(resolution?.isNotFound ? "Not found" : shownId)
  return (
    <PageFrame
      toolbar={
        <PageToolbar
          title={resolution?.isNotFound ? "Not found" : shownId}
          primaryAction={
            resolution ? (
              <ButtonLink to="/" variant="primary" icon={Plus}>
                New link
              </ButtonLink>
            ) : null
          }
        />
      }
    >
      <PageContent>
        {resolution === null ? (
          <p className="text-dim">Loading…</p>
        ) : resolution.isNotFound ? (
          <p role="alert" className="text-dim">
            Nothing at /{shownId}. It may have expired, been opened once and burned, been deleted, or never existed.
          </p>
        ) : (
          <p role="alert" className="text-danger">
            {resolution.failureText}
          </p>
        )}
      </PageContent>
    </PageFrame>
  )
}
