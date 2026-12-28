function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function toDate(value?: string | Date | null): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Formats a Gregorian date as YYYY/MM/DD with Latin digits. */
export function formatOrderDate(value?: string | Date | null): string {
  const dateOnly = typeof value === "string" ? value.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null
  if (dateOnly) return `${dateOnly[1]}/${dateOnly[2]}/${dateOnly[3]}`

  const date = toDate(value)
  if (!date) return "-"
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}

/** Formats a Gregorian date and time as YYYY/MM/DD HH:mm with Latin digits. */
export function formatOrderDateTime(value?: string | Date | null): string {
  const date = toDate(value)
  if (!date) return "-"
  return `${formatOrderDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
