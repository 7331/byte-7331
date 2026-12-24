import type { LucideIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"

import { PasteNavigationLink } from "@/components/paste_navigation_link"
import { useSiteNavigation } from "@/components/site_navigation"
import { cn } from "@/lib/utils"
import { Button as ShadcnButton, buttonVariants } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"

export type ButtonVariant = "default" | "primary" | "danger" | "plain"

const buttonVariantNames = {
  default: "secondary",
  primary: "default",
  danger: "destructive",
  plain: "ghost",
} as const

function buttonClassName({ variant, className }: { variant: ButtonVariant; className?: string }): string {
  return cn(
    buttonVariants({ variant: buttonVariantNames[variant] }),
    "interactive-control relative cursor-pointer select-none disabled:cursor-default max-sm:touch-target-hit-area",
    className,
  )
}

function ButtonContent({
  icon: Icon,
  labelHiddenOnPhones,
  children,
}: {
  icon?: LucideIcon
  labelHiddenOnPhones?: boolean
  children?: ReactNode
}) {
  return (
    <>
      {Icon ? <Icon aria-hidden="true" size={15} strokeWidth={2} className="shrink-0" /> : null}
      {children !== undefined ? (
        <span className={cn(labelHiddenOnPhones && Icon && "max-sm:sr-only")}>{children}</span>
      ) : null}
    </>
  )
}

export function Button({
  variant = "default",
  icon,
  labelHiddenOnPhones,
  className,
  children,
  ...buttonProps
}: ComponentProps<"button"> & { variant?: ButtonVariant; icon?: LucideIcon; labelHiddenOnPhones?: boolean }) {
  return (
    <ShadcnButton
      type="button"
      variant={buttonVariantNames[variant]}
      className={cn("interactive-control relative cursor-pointer max-sm:touch-target-hit-area", className)}
      {...buttonProps}
    >
      <ButtonContent icon={icon} labelHiddenOnPhones={labelHiddenOnPhones}>
        {children}
      </ButtonContent>
    </ShadcnButton>
  )
}

export function ButtonLink({
  to,
  variant = "default",
  icon,
  ariaLabel,
  className,
  children,
}: {
  to: string
  variant?: ButtonVariant
  icon?: LucideIcon
  ariaLabel?: string
  className?: string
  children?: ReactNode
}) {
  const { currentPath, navigateToPath } = useSiteNavigation()
  return (
    <PasteNavigationLink
      to={to}
      navigateToPath={navigateToPath}
      ariaLabel={ariaLabel}
      ariaCurrent={currentPath === to ? "page" : undefined}
      className={buttonClassName({ variant, className })}
    >
      <ButtonContent icon={icon}>{children}</ButtonContent>
    </PasteNavigationLink>
  )
}

export function ButtonSelect({
  id,
  accessibleLabel,
  value,
  onValueChange,
  className,
  children,
}: {
  id: string
  accessibleLabel: string
  value: string
  onValueChange(nextValue: string): void
  className?: string
  children: ReactNode
}) {
  return (
    <NativeSelect
      id={id}
      aria-label={accessibleLabel}
      value={value}
      onChange={(changeEvent) => onValueChange(changeEvent.target.value)}
      className={cn("cursor-pointer", className)}
    >
      {children}
    </NativeSelect>
  )
}
