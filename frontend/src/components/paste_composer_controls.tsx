// A link's settings sit in a popover, out of the way of the text.
import { Flame, Lock, LockOpen, SlidersHorizontal } from "lucide-react"

import { Button, ButtonSelect } from "@/components/buttons"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { expiryChoices, keepExpiry, type PasteComposerState } from "@/hooks/use_paste_composer"
import { chosenButtonClassName } from "@/lib/shared_class_names"

function PasteComposerControls({ composer }: { composer: PasteComposerState }) {
  return (
    <>
      <label className="grid gap-1.5 text-xs text-dim">
        Expires
        <ButtonSelect
          id="paste_expiry_select"
          accessibleLabel="Expires"
          value={composer.expirySeconds}
          onValueChange={composer.setExpirySeconds}
        >
          {!composer.isNewPaste ? <option value={keepExpiry}>Keep the current expiry</option> : null}
          {expiryChoices.map((expiryChoice) => (
            <option key={expiryChoice.seconds} value={expiryChoice.seconds}>
              {expiryChoice.label}
            </option>
          ))}
        </ButtonSelect>
      </label>
      {composer.isNewPaste ? (
        <>
          <Button
            id="paste_burn_button"
            icon={Flame}
            aria-pressed={composer.burnsAfterOpening}
            className={composer.burnsAfterOpening ? chosenButtonClassName : undefined}
            onClick={composer.toggleBurnAfterOpening}
          >
            Burn after opening
          </Button>
          <label className="grid gap-1.5 text-xs text-dim">
            Password
            <Input
              id="paste_password_input"
              type="password"
              autoComplete="new-password"
              placeholder="None"
              value={composer.password}
              onChange={(changeEvent) => composer.setPassword(changeEvent.target.value)}
            />
          </label>
          {!composer.password && !composer.burnsAfterOpening ? (
            <Button
              id="paste_encrypt_button"
              icon={composer.isEncrypted ? Lock : LockOpen}
              aria-pressed={composer.isEncrypted}
              className={composer.isEncrypted ? chosenButtonClassName : undefined}
              onClick={composer.toggleEncryption}
            >
              {composer.isEncrypted ? "Encrypted" : "Encrypt"}
            </Button>
          ) : null}
        </>
      ) : null}
    </>
  )
}

export function PasteComposerSettings({ composer }: { composer: PasteComposerState }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button id="paste_options" variant="plain" icon={SlidersHorizontal}>
          Settings
        </Button>
      </PopoverTrigger>
      <PopoverContent
        id="paste_settings_section"
        align="start"
        aria-label="Link settings"
        className="grid max-w-[calc(100vw-2rem)] gap-4"
      >
        <PasteComposerControls composer={composer} />
      </PopoverContent>
    </Popover>
  )
}

// The notes under a paste's settings: what will happen to the link, and the size limit once it is reached.
export function PasteComposerNotes({ composer, className }: { composer: PasteComposerState; className: string }) {
  const settingsText = [
    composer.burnsAfterOpening ? "Burns after opening" : null,
    composer.chosenExpiryLabel ? `Expires: ${composer.chosenExpiryLabel}` : null,
  ]
    .filter(Boolean)
    .join(" · ")
  return (
    <>
      {composer.isNewPaste ? <p className={`${className} text-dim`}>{settingsText}</p> : null}
      {composer.contentIsTooLong ? (
        <p id="paste_too_long_note" role="status" className={`${className} text-danger`}>
          That's the limit: 2,000,000 characters.
        </p>
      ) : null}
      {composer.isNewPaste && composer.password ? (
        <p id="paste_password_note" className={`${className} text-dim`}>
          Encrypted with your password. Send it separately: nobody can recover it.
        </p>
      ) : composer.isNewPaste && composer.linkCarriesKey ? (
        <p id="paste_encryption_note" className={`${className} text-dim`}>
          Encrypted in this browser. The key lives in the link after #, so if you lose the link the text is gone.
        </p>
      ) : null}
    </>
  )
}
