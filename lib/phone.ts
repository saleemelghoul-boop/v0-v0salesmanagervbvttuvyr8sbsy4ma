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
