import type { EncryptedText } from "@/lib/paste_api"

function encodeBase64Url(bytes: Uint8Array): string {
  let binaryText = ""
  for (const byteValue of bytes) binaryText += String.fromCharCode(byteValue)
  return btoa(binaryText).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
}

function decodeBase64Url(encodedText: string): Uint8Array<ArrayBuffer> {
  const binaryText = atob(encodedText.replaceAll("-", "+").replaceAll("_", "/"))
  return Uint8Array.from(binaryText, (character) => character.charCodeAt(0))
}

// AES-GCM authenticates the ciphertext; every write uses a fresh 96-bit nonce.
// https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt
export async function encryptPasteText(
  content: string,
  { existingKey }: { existingKey?: string } = {},
): Promise<{ encrypted: EncryptedText; key: string }> {
  const keyBytes = existingKey ? decodeBase64Url(existingKey) : crypto.getRandomValues(new Uint8Array(32))
  const encryptionKey = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"])
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce },
    encryptionKey,
    new TextEncoder().encode(content),
  )
  return {
    encrypted: { version: 1, nonce: encodeBase64Url(nonce), ciphertext: encodeBase64Url(new Uint8Array(ciphertext)) },
    key: encodeBase64Url(keyBytes),
  }
}

const invalidKeyMessage = "The decryption key or paste is invalid."

export async function decryptPasteText(
  encrypted: EncryptedText,
  { encodedKey }: { encodedKey: string },
): Promise<string> {
  if (encrypted.version !== 1) throw new Error("This encrypted paste uses an unsupported version.")
  let keyBytes: Uint8Array<ArrayBuffer>
  let nonce: Uint8Array<ArrayBuffer>
  try {
    // atob() throws its own InvalidCharacterError on a mistyped key; the visitor sees the key is wrong instead.
    keyBytes = decodeBase64Url(encodedKey)
    nonce = decodeBase64Url(encrypted.nonce)
  } catch {
    throw new Error(invalidKeyMessage)
  }
  if (keyBytes.length !== 32 || nonce.length !== 12) throw new Error(invalidKeyMessage)
  const encryptionKey = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"])
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: nonce },
      encryptionKey,
      decodeBase64Url(encrypted.ciphertext),
    )
    return new TextDecoder("utf-8", { fatal: true }).decode(plaintext)
  } catch {
    throw new Error("This key cannot unlock the paste, or the encrypted content was damaged.")
  }
}

// A password becomes two values: the key that encrypts the text, which never leaves this browser, and the open key the
// server asks for before it hands over (or burns) the encrypted text. The iteration count is OWASP's for PBKDF2-SHA256:
// https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#pbkdf2
const passwordIterationCount = 600_000

export interface PasswordKeys {
  salt: string
  encryptionKey: string
  openKey: string
}

export async function derivePasswordKeys(
  password: string,
  { existingSalt }: { existingSalt?: string } = {},
): Promise<PasswordKeys> {
  const saltBytes = existingSalt ? decodeBase64Url(existingSalt) : crypto.getRandomValues(new Uint8Array(16))
  const passwordKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ])
  const derivedBytes = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: passwordIterationCount },
      passwordKey,
      512,
    ),
  )
  return {
    salt: encodeBase64Url(saltBytes),
    encryptionKey: encodeBase64Url(derivedBytes.slice(0, 32)),
    openKey: encodeBase64Url(derivedBytes.slice(32)),
  }
}

// An image that burns travels as its 12-byte nonce followed by the encrypted bytes.
export async function encryptImage(imageBlob: Blob): Promise<{ sealedImage: Blob; key: string }> {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32))
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const encryptionKey = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"])
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce },
    encryptionKey,
    await imageBlob.arrayBuffer(),
  )
  return { sealedImage: new Blob([nonce, ciphertext]), key: encodeBase64Url(keyBytes) }
}

// Read before opening, because opening burns the image: a damaged link must not cost anyone the picture.
export async function importImageKey(encodedKey: string): Promise<CryptoKey> {
  try {
    const keyBytes = decodeBase64Url(encodedKey)
    if (keyBytes.length === 32) return await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"])
  } catch {
    // Falls through to the message below.
  }
  throw new Error("This link is missing part of its key. Open the full link.")
}

export async function decryptImage(
  sealedImage: ArrayBuffer,
  { encryptionKey }: { encryptionKey: CryptoKey },
): Promise<Blob> {
  try {
    const nonce = sealedImage.slice(0, 12)
    return new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, encryptionKey, sealedImage.slice(12))])
  } catch {
    throw new Error("This link's key doesn't fit the image, and the image is gone now.")
  }
}
