// Asks before something irreversible (deleting a paste or an upload) in one shared Radix AlertDialog:
// `askForDeletionConfirmation` resolves true only for an explicit yes; Escape or Cancel resolves false. Focus goes
// back to whatever asked (the Delete that was pressed) when it closes, if that is still on the page.
import { Trash2 } from "lucide-react"
import { AlertDialog as AlertDialogPrimitive } from "radix-ui"
import { useCallback, useRef, useState, type ReactNode } from "react"

import { Button } from "@/components/buttons"
import {
  DeletionConfirmationContext,
  type AskForDeletionConfirmation,
  type DeletionQuestion,
} from "@/hooks/use_deletion_confirmation"
import { dialogOverlayClassName, dialogPanelClassName } from "@/lib/shared_class_names"
import { returnFocusToElement } from "@/lib/focus_return"

export function DeletionConfirmationProvider({ children }: { children: ReactNode }) {
  const [openQuestion, setOpenQuestion] = useState<DeletionQuestion | null>(null)
  const [dialogIsOpen, setDialogIsOpen] = useState(false)
  const settleOpenQuestion = useRef<((accepted: boolean) => void) | null>(null)
  const askingElement = useRef<Element | null>(null)

  const finishConfirmation = useCallback((accepted: boolean) => {
    const settle = settleOpenQuestion.current
    settleOpenQuestion.current = null
    setDialogIsOpen(false)
    settle?.(accepted)
  }, [])

  const askForDeletionConfirmation = useCallback<AskForDeletionConfirmation>(
    (deletionQuestion) => {
      finishConfirmation(false)
      askingElement.current = document.activeElement
      setOpenQuestion(deletionQuestion)
      setDialogIsOpen(true)
      return new Promise((resolve) => {
        settleOpenQuestion.current = resolve
      })
    },
    [finishConfirmation],
  )

  return (
    <DeletionConfirmationContext value={askForDeletionConfirmation}>
      {children}
      <AlertDialogPrimitive.Root
        open={dialogIsOpen}
        onOpenChange={(nextIsOpen) => (nextIsOpen ? undefined : finishConfirmation(false))}
      >
        <AlertDialogPrimitive.Portal>
          <AlertDialogPrimitive.Overlay className={dialogOverlayClassName} />
          <AlertDialogPrimitive.Content
            data-testid="deletion_confirmation_dialog"
            className={dialogPanelClassName}
            onCloseAutoFocus={(closeEvent) => {
              if (returnFocusToElement(askingElement.current)) closeEvent.preventDefault()
            }}
          >
            <AlertDialogPrimitive.Title className="text-[16px] font-medium text-white">
              {openQuestion?.title}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="text-dim">
              {openQuestion?.message}
            </AlertDialogPrimitive.Description>
            <div className="mt-2 flex justify-end gap-2">
              <AlertDialogPrimitive.Cancel asChild>
                <Button id="cancel_deletion_button">Cancel</Button>
              </AlertDialogPrimitive.Cancel>
              <AlertDialogPrimitive.Action asChild>
                <Button
                  id="confirm_deletion_button"
                  variant="danger"
                  icon={Trash2}
                  onClick={() => finishConfirmation(true)}
                >
                  {openQuestion?.acceptLabel ?? "Delete"}
                </Button>
              </AlertDialogPrimitive.Action>
            </div>
          </AlertDialogPrimitive.Content>
        </AlertDialogPrimitive.Portal>
      </AlertDialogPrimitive.Root>
    </DeletionConfirmationContext>
  )
}
