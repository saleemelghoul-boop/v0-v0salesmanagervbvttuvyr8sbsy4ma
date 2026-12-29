const HASH_PREFIX = "sha256$"
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"

export function generatePassword(length = 10): string {
  const alphabetLength = PASSWORD_ALPHABET.length
  // Reject the byte range that would bias the modulo so every character is equally likely.
  const maxUnbiasedByte = 256 - (256 % alphabetLength)
  let password = ""

  while (password.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length * 2))
    for (const byte of bytes) {
      if (byte >= maxUnbiasedByte) continue
      password += PASSWORD_ALPHABET[byte % alphabetLength]
      if (password.length === length) break
    }
  }

  return password
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}

async function digest(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest("SHA-256", encoded)
  return toHex(hash)
}

export async function hashPassword(password: string): Promise<string> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16))
  const salt = toHex(saltBytes.buffer)
  const hash = await digest(`${salt}:${password}`)
  return `${HASH_PREFIX}${salt}$${hash}`
}

/**
 * Center passwords are stored as sha256$salt$hash, while older accounts still
 * use the legacy plain value. Both formats are accepted on login.
 */
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false
  if (!stored.startsWith(HASH_PREFIX)) return stored === password

  const [, salt, expected] = stored.split("$")
  if (!salt || !expected) return false

  const candidate = await digest(`${salt}:${password}`)
  if (candidate.length !== expected.length) return false

  let difference = 0
  for (let index = 0; index < candidate.length; index += 1) {
    difference |= candidate.charCodeAt(index) ^ expected.charCodeAt(index)
  }
  return difference === 0
}
