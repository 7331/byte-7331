// Reads a custom lifetime for an image link, and picks the unit to show one in.
import {
  lifetimeUnits,
  maximumLifetimeSeconds,
  minimumLifetimeSeconds,
  type LifetimeUnit,
} from "@/lib/media_upload_types"

// The largest unit that holds the lifetime whole: 2 days, not 48 hours.
export function pickUnitForLifetime(lifetimeSeconds: number): LifetimeUnit {
  return (
    [...lifetimeUnits].reverse().find((lifetimeUnit) => lifetimeSeconds % lifetimeUnit.seconds === 0) ??
    lifetimeUnits[0]
  )
}

// The lifetime a custom amount asks for, or null when it isn't a number between a minute and a year.
export function readCustomLifetimeSeconds(
  amountText: string,
  { lifetimeUnit }: { lifetimeUnit: LifetimeUnit },
): number | null {
  const amount = Number(amountText.replace(",", "."))
  if (amountText.trim() === "" || !Number.isFinite(amount) || amount <= 0) return null
  const lifetimeSeconds = Math.round(amount * lifetimeUnit.seconds)
  return lifetimeSeconds >= minimumLifetimeSeconds && lifetimeSeconds <= maximumLifetimeSeconds ? lifetimeSeconds : null
}
