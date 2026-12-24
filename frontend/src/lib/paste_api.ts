export interface EncryptedText {
  ciphertext: string
  nonce: string
  version: number
}

// A sealed paste (burn or password) shows what it is but not its text until it is opened.
export interface PasteResponse {
  id: string
  title: string
  language: string
  content: string | null
  encrypted: EncryptedText | null
  is_encrypted: boolean
  password_salt: string | null
  burns_after_opening: boolean
  is_sealed: boolean
  can_edit: boolean
  created_at: string
  expires_at: string
}
export interface CreatedPaste {
  paste: PasteResponse
  edit_key: string
}

export const pasteContentMaximumLength = 2_000_000
export const noConnectionMessage = "No connection."

// The server answers with a status only; the words people read are written here.
const failureMessagesByStatus: Record<number, string> = {
  400: "The server didn't accept that.",
  404: "That link has expired, been deleted, or never existed.",
  413: "That's too big.",
  422: "The server didn't accept that.",
  429: "Too many requests. Wait a minute and try again.",
  507: "The server is full. Try again later.",
}

export class ApplicationApiFailure extends Error {
  status: number

  constructor(status: number) {
    super(failureMessagesByStatus[status] ?? `Request failed (${status}).`)
    this.name = "ApplicationApiFailure"
    this.status = status
  }
}

// Every API call except the upload (which needs XHR for progress).
export async function requestApplicationApi<ResponseType>(
  path: string,
  { method = "GET", body, editKey }: { method?: string; body?: unknown; editKey?: string } = {},
): Promise<ResponseType> {
  // fetch() rejects with a TypeError ("Failed to fetch", "Load failed") only when no answer came back
  // (https://developer.mozilla.org/en-US/docs/Web/API/Window/fetch#exceptions).
  const response = await fetch(path, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(editKey ? { "X-Edit-Key": editKey } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch((fetchFailure: unknown) => {
    throw fetchFailure instanceof TypeError ? new Error(noConnectionMessage) : fetchFailure
  })
  if (!response.ok) throw new ApplicationApiFailure(response.status)
  return (await response.json()) as ResponseType
}

// A sentence ends with one full stop: "No connection." stays as it is.
export function endWithFullStop(text: string): string {
  const trimmedText = text.trim()
  return /[.!?…]$/.test(trimmedText) ? trimmedText : `${trimmedText}.`
}

export function describePasteFailure(failure: unknown): string {
  return failure instanceof Error ? endWithFullStop(failure.message) : "Something went wrong. Try again."
}

// This browser keeps the key that edits and deletes each paste it made; clearing its data gives them up.
const sessionEditKeys = new Map<string, string>()

export function readPasteEditKey(pasteId: string): string | undefined {
  try {
    return localStorage.getItem(`paste.edit_key.${pasteId}`) || sessionEditKeys.get(pasteId)
  } catch {
    return sessionEditKeys.get(pasteId)
  }
}

export function forgetPasteEditKey(pasteId: string): void {
  sessionEditKeys.delete(pasteId)
  try {
    localStorage.removeItem(`paste.edit_key.${pasteId}`)
  } catch {
    // Nothing stored.
  }
}

export function rememberPasteEditKey(pasteId: string, { editKey }: { editKey: string }): void {
  sessionEditKeys.set(pasteId, editKey)
  try {
    localStorage.setItem(`paste.edit_key.${pasteId}`, editKey)
  } catch {
    throw new Error("This browser cannot save the edit key. Keep this page open to manage the paste.")
  }
}
