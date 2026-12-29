const EASTERN_ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹"

export function normalizePhone(value: string): string {
  return (value || "")
    .replace(/[٠-٩]/g, (digit) => String(EASTERN_ARABIC_DIGITS.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/\D/g, "")
}

export function isValidPhoneDigits(digits: string): boolean {
  return digits.length >= 7 && digits.length <= 15
}

// Local numbers are stored in national format (09…), while wa.me expects the international prefix.
export function toWhatsAppNumber(raw?: string | null): string {
  const digits = normalizePhone(raw || "")
  if (digits.startsWith("00")) return digits.slice(2)
  if (digits.startsWith("0")) return `218${digits.slice(1)}`
  return digits
}
