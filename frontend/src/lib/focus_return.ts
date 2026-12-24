// Where focus goes when a dialog or a confirmation closes: back to the control that opened it, as long as that control
// is still on the page and can take focus (a deleted item's `[delete]` is gone). Radix calls onCloseAutoFocus on close
// (https://www.radix-ui.com/primitives/docs/components/dialog#content); returning true means focus was placed here.
export function returnFocusToElement(openingElement: Element | null): boolean {
  if (!(openingElement instanceof HTMLElement) || !openingElement.isConnected || openingElement === document.body)
    return false
  openingElement.focus({ preventScroll: true })
  return document.activeElement === openingElement
}
