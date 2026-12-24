// An image link's `Expires: 1 day` button: presets and a custom amount, any lifetime from a minute to a year. The server
// checks the same bounds; hooks/use_stored_image_lifetime.ts remembers the last choice.
import { useState } from "react"

import { ButtonSelect } from "@/components/buttons"
import { Input } from "@/components/ui/input"
import { pickUnitForLifetime, readCustomLifetimeSeconds } from "@/lib/image_lifetimes"
import { lifetimePresets, lifetimeUnits, type LifetimeUnit } from "@/lib/media_upload_types"

const customChoiceValue = "custom"

export function ImageLifetimeChoice({
  selectedLifetimeSeconds,
  onSelectLifetime,
  onCustomLifetimeValidityChange,
}: {
  selectedLifetimeSeconds: number
  onSelectLifetime(lifetimeSeconds: number): void
  onCustomLifetimeValidityChange(customLifetimeIsValid: boolean): void
}) {
  const selectedIsPreset = lifetimePresets.some((lifetimePreset) => lifetimePreset.seconds === selectedLifetimeSeconds)
  const startingUnit = pickUnitForLifetime(selectedLifetimeSeconds)
  const [customIsChosen, setCustomIsChosen] = useState(!selectedIsPreset)
  const [customAmountText, setCustomAmountText] = useState(String(selectedLifetimeSeconds / startingUnit.seconds))
  const [customUnit, setCustomUnit] = useState<LifetimeUnit>(startingUnit)
  const [customLifetimeIsInvalid, setCustomLifetimeIsInvalid] = useState(false)

  function applyCustomLifetime({ amountText, lifetimeUnit }: { amountText: string; lifetimeUnit: LifetimeUnit }) {
    setCustomAmountText(amountText)
    setCustomUnit(lifetimeUnit)
    const customLifetimeSeconds = readCustomLifetimeSeconds(amountText, { lifetimeUnit })
    setCustomLifetimeIsInvalid(customLifetimeSeconds === null)
    onCustomLifetimeValidityChange(customLifetimeSeconds !== null)
    if (customLifetimeSeconds !== null) onSelectLifetime(customLifetimeSeconds)
  }

  function chooseLifetime(pickedValue: string) {
    if (pickedValue === customChoiceValue) {
      setCustomIsChosen(true)
      applyCustomLifetime({ amountText: customAmountText, lifetimeUnit: customUnit })
      return
    }
    setCustomIsChosen(false)
    setCustomLifetimeIsInvalid(false)
    onCustomLifetimeValidityChange(true)
    onSelectLifetime(Number(pickedValue))
  }

  return (
    <>
      <label className="flex items-center gap-2 text-xs text-dim">
        Expires
        <ButtonSelect
          id="image_lifetime_select"
          accessibleLabel="Link expires after"
          value={customIsChosen ? customChoiceValue : String(selectedLifetimeSeconds)}
          onValueChange={chooseLifetime}
        >
          {lifetimePresets.map((lifetimePreset) => (
            <option key={lifetimePreset.seconds} value={lifetimePreset.seconds}>
              {lifetimePreset.label}
            </option>
          ))}
          <option value={customChoiceValue}>Custom…</option>
        </ButtonSelect>
      </label>
      {customIsChosen ? (
        <span className="inline-flex shrink-0 items-center gap-1.5">
          <Input
            id="custom_lifetime_amount_input"
            aria-label="How many"
            inputMode="decimal"
            autoComplete="off"
            value={customAmountText}
            aria-invalid={customLifetimeIsInvalid || undefined}
            aria-describedby={customLifetimeIsInvalid ? "custom_lifetime_error" : undefined}
            onChange={(changeEvent) =>
              applyCustomLifetime({ amountText: changeEvent.target.value, lifetimeUnit: customUnit })
            }
            className="h-8 w-14 rounded-[4px] border border-black/40 bg-well text-center text-base text-ink outline-none focus:border-accent sm:text-[13px]"
          />
          <ButtonSelect
            id="custom_lifetime_unit_select"
            accessibleLabel="Unit"
            value={customUnit.name}
            onValueChange={(pickedUnitName) => {
              const pickedUnit = lifetimeUnits.find((lifetimeUnit) => lifetimeUnit.name === pickedUnitName)
              if (pickedUnit) applyCustomLifetime({ amountText: customAmountText, lifetimeUnit: pickedUnit })
            }}
          >
            {lifetimeUnits.map((lifetimeUnit) => (
              <option key={lifetimeUnit.name} value={lifetimeUnit.name}>
                {lifetimeUnit.label}
              </option>
            ))}
          </ButtonSelect>
          {customLifetimeIsInvalid ? (
            <span id="custom_lifetime_error" role="alert" className="text-[12.5px] whitespace-nowrap text-danger">
              1 min to 1 year
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  )
}
