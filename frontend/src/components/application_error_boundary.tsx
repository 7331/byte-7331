// The last catch at the root: a render error (or a page chunk that failed to load) shows a plain line and a
// Reload button instead of a blank page. React catches render errors only in a class component's
// getDerivedStateFromError (https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary).
import { Component, type ReactNode } from "react"

import { Button } from "@/components/buttons"

export class ApplicationErrorBoundary extends Component<{ children: ReactNode }, { failedToRender: boolean }> {
  state = { failedToRender: false }

  static getDerivedStateFromError(): { failedToRender: boolean } {
    return { failedToRender: true }
  }

  componentDidCatch(renderError: unknown): void {
    console.error("paste: the page failed to render", renderError)
  }

  render(): ReactNode {
    if (!this.state.failedToRender) return this.props.children
    return (
      <main role="alert" className="mx-auto flex min-h-dvh max-w-3xl flex-col items-start gap-3 px-4 pt-8 sm:px-6">
        <h1 className="text-[17px] font-medium text-white">Something broke</h1>
        <p className="text-dim">This page failed to load.</p>
        <Button id="reload_page_button" variant="primary" onClick={() => location.reload()}>
          Reload
        </Button>
      </main>
    )
  }
}
