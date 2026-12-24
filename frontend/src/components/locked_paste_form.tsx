// What stands in front of a paste's text: the key from its link, its password, or the one tap that burns it.
import { Flame, Lock, LockOpen } from "lucide-react"
import type { SubmitEvent } from "react"

import { Button } from "@/components/buttons"
import { BytePortrait } from "@/components/byte_portrait"
import { Input } from "@/components/ui/input"
import type { PasteResponse } from "@/lib/paste_api"
import { textFieldClassName, wellClassName } from "@/lib/shared_class_names"
import { cn } from "@/lib/utils"

export function LockedPasteForm({
  paste,
  hasLinkKey,
  failureText,
  isOpening,
  onEnterKey,
  onOpen,
}: {
  paste: PasteResponse
  hasLinkKey: boolean
  failureText: string
  isOpening: boolean
  onEnterKey(enteredKey: string): void
  onOpen(password: string): void
}) {
  const asksForPassword = paste.password_salt !== null
  // The key comes before the tap: without it, opening would burn text nobody can read.
  const asksForLinkKey = paste.is_encrypted && !asksForPassword && (!hasLinkKey || !paste.is_sealed)
  const willBurn = paste.is_sealed && paste.burns_after_opening && !asksForLinkKey

  function submitForm(submitEvent: SubmitEvent<HTMLFormElement>) {
    submitEvent.preventDefault()
    const enteredSecret = String(new FormData(submitEvent.currentTarget).get("secret") ?? "")
    if (asksForLinkKey) onEnterKey(enteredSecret.trim())
    else onOpen(enteredSecret)
  }

  return (
    <>
      {willBurn ? <BytePortrait scale={2} className="mx-auto mb-4 block" /> : null}
      <form
        id="unlock_form"
        onSubmit={submitForm}
        aria-labelledby="unlock_title"
        className={cn(wellClassName, "flex flex-col gap-3")}
      >
        <h2 id="unlock_title" className="flex items-center gap-2 text-[16px] font-medium text-white">
          {willBurn && !asksForPassword ? (
            <Flame aria-hidden="true" size={16} strokeWidth={2} />
          ) : (
            <Lock aria-hidden="true" size={16} strokeWidth={2} />
          )}
          {asksForLinkKey
            ? "This text is encrypted"
            : asksForPassword
              ? "This text has a password"
              : "This text opens once"}
        </h2>
        {asksForLinkKey ? (
          <p className="text-dim">Open its full link, or enter the key from it (the part after #key=).</p>
        ) : null}
        {willBurn ? <p className="text-dim">It's deleted as soon as you open it, so copy what you need.</p> : null}
        <div className="flex gap-2">
          {asksForLinkKey || asksForPassword ? (
            <Input
              key={asksForPassword ? "password" : "key"}
              id="unlock_key_input"
              name="secret"
              type={asksForPassword ? "password" : "text"}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              required
              autoFocus
              placeholder={asksForPassword ? "Password" : "Key"}
              aria-label={asksForPassword ? "Password" : "Decryption key"}
              aria-invalid={failureText ? true : undefined}
              aria-describedby={failureText ? "unlock_failure" : undefined}
              className={cn(textFieldClassName, "font-mono")}
            />
          ) : null}
          <Button
            id="unlock_paste_button"
            type="submit"
            variant="primary"
            icon={willBurn ? Flame : LockOpen}
            disabled={isOpening}
          >
            {isOpening ? "Opening…" : willBurn ? "Open once" : "Unlock"}
          </Button>
        </div>
        {failureText ? (
          <p id="unlock_failure" role="alert" className="text-danger">
            {failureText}
          </p>
        ) : null}
      </form>
    </>
  )
}
