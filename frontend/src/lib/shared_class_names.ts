// Looks several screens share.

// Dialogs (the deletion confirmation, the uploads dialog): the page darkened behind one plain dark box, centred on wide
// screens and a bottom sheet on phones, clear of the home indicator.
export const dialogOverlayClassName = "animate-fade-in fixed inset-0 z-50 bg-background/70 backdrop-blur-sm"
export const dialogPanelClassName =
  "animate-pop-in fixed z-50 flex flex-col gap-3 border border-well-border bg-toolbar p-4 shadow-[0_16px_48px_rgba(0,0,0,0.6)] outline-none max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[85dvh] max-sm:rounded-t-xl max-sm:border-b-0 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:top-1/2 sm:left-1/2 sm:w-[min(28rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl"

// A one-line text field, Bootstrap's dark input. 16px on phones so iOS doesn't zoom into it.
export const textFieldClassName =
  "h-10 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base text-ink outline-none placeholder:text-faint focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 sm:text-sm"

// The box on a page that asks you to open something, Ghostbin's `.well`.
export const wellClassName = "rounded-md border border-well-border bg-well p-4"

// A setting that is switched on.
export const chosenButtonClassName = "bg-[#2d4a2d] text-[#b5e0b0] hover:bg-[#355735]"
