// A short buzz after you save, copy or switch. Browsers that can't, like Safari, skip it.
// https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate
export function vibrateBriefly(): void {
  if (
    typeof navigator.vibrate !== "function" ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return
  try {
    navigator.vibrate(12)
  } catch {
    // No buzz, but what you pressed still works.
  }
}
