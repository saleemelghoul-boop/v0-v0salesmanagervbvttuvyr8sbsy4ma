import type { PromoterVisit } from "./promoter-visits"

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

export function formatReportDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatReportTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const CSV_HEADERS = ["اسم المندوب", "التاريخ", "الوقت", "اسم المركز"]

function toCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, " ").trim()
  // Prevent spreadsheet apps from evaluating cell text as a formula.
  const guarded = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized
  return `"${guarded.replace(/"/g, '""')}"`
}

export function buildVisitReportsCsv(visits: PromoterVisit[]): string {
  const rows = visits.map((visit) => [
    visit.promoterName,
    formatReportDate(visit.visitedAt),
    formatReportTime(visit.visitedAt),
    visit.centerName,
  ])

  const lines = [CSV_HEADERS, ...rows].map((cells) => cells.map(toCsvCell).join(","))
  // The BOM keeps Arabic text readable when the file is opened in Excel.
  return `\uFEFF${lines.join("\r\n")}`
}

export function downloadVisitReportsCsv(visits: PromoterVisit[], fileName: string): void {
  const blob = new Blob([buildVisitReportsCsv(visits)], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
