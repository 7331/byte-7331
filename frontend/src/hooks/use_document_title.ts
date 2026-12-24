import { useEffect } from "react"

export function useDocumentTitle(pageName: string | null): void {
  useEffect(() => {
    document.title = pageName ? `${pageName} · byte` : "byte"
  }, [pageName])
}
