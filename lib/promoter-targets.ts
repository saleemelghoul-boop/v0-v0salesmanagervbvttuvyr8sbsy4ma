import { supabase } from "./supabase-client"
import { toWhatsAppNumber } from "./phone"
import { getPeriodBounds, PROMOTER_TARGETS_TYPE } from "./promoter-visits"

export type PromoterTargetPeriod = "daily" | "weekly" | "monthly"

export interface PromoterTargetSettings {
  dailyVisits: number
  workingDays: number
}

export const DEFAULT_PROMOTER_TARGET_SETTINGS: PromoterTargetSettings = {
  dailyVisits: 5,
  workingDays: 24,
}

export const PROMOTER_TARGET_WEEKLY_MULTIPLIER = 5
export const MIN_DAILY_VISITS = 1
export const MAX_DAILY_VISITS = 100
export const MIN_WORKING_DAYS = 1
export const MAX_WORKING_DAYS = 31

export const PROMOTER_TARGET_PERIODS: { value: PromoterTargetPeriod; label: string; targetLabel: string }[] = [
  { value: "daily", label: "يومي", targetLabel: "الهدف اليومي" },
  { value: "weekly", label: "أسبوعي", targetLabel: "الهدف الأسبوعي" },
  { value: "monthly", label: "شهري", targetLabel: "الهدف الشهري" },
]

export function getPromoterTargetPeriodMeta(period: PromoterTargetPeriod) {
  return PROMOTER_TARGET_PERIODS.find((item) => item.value === period) ?? PROMOTER_TARGET_PERIODS[0]
}

function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(parsed)))
}

export function clampDailyVisits(value: unknown): number {
  return clampInteger(value, MIN_DAILY_VISITS, MAX_DAILY_VISITS, DEFAULT_PROMOTER_TARGET_SETTINGS.dailyVisits)
}

export function clampWorkingDays(value: unknown): number {
  return clampInteger(value, MIN_WORKING_DAYS, MAX_WORKING_DAYS, DEFAULT_PROMOTER_TARGET_SETTINGS.workingDays)
}

export interface PromoterTargetValues {
  daily: number
  weekly: number
  monthly: number
}

export function getPromoterTargetValues(settings: PromoterTargetSettings): PromoterTargetValues {
  const daily = clampDailyVisits(settings?.dailyVisits)
  const workingDays = clampWorkingDays(settings?.workingDays)
  return {
    daily,
    weekly: daily * PROMOTER_TARGET_WEEKLY_MULTIPLIER,
    monthly: daily * workingDays,
  }
}

export function normalizePromoterTargetSettings(
  input: Partial<PromoterTargetSettings> | null | undefined,
): PromoterTargetSettings {
  return {
    dailyVisits: clampDailyVisits(input?.dailyVisits),
    workingDays: clampWorkingDays(input?.workingDays),
  }
}

const RANGE_DATE_FORMATTER = new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
  day: "numeric",
  month: "long",
})

/** Human readable label for the date range the active target is measured against. */
export function formatPromoterTargetRange(period: PromoterTargetPeriod, now = new Date()): string {
  const { start, end } = getPeriodBounds(period, now)
  if (period === "daily") return RANGE_DATE_FORMATTER.format(start)
  const lastDay = new Date(end.getTime() - 1)
  return `${RANGE_DATE_FORMATTER.format(start)} – ${RANGE_DATE_FORMATTER.format(lastDay)}`
}

const SETTINGS_PREFIX = "PT1:"

interface TargetSettingsPayload {
  d: number
  w: number
  u: string
}

function parseTargetSettingsRow(row: { message: string | null }): PromoterTargetSettings | null {
  if (!row.message?.startsWith(SETTINGS_PREFIX)) return null
  try {
    // Older rows also carried weekly/monthly overrides; only the two base fields are used now.
    const payload = JSON.parse(row.message.slice(SETTINGS_PREFIX.length)) as Partial<TargetSettingsPayload>
    return normalizePromoterTargetSettings({ dailyVisits: payload.d, workingDays: payload.w })
  } catch {
    return null
  }
}

export async function getPromoterTargetSettings(): Promise<PromoterTargetSettings> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_TARGETS_TYPE)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[v0] Error loading promoter target settings:", error)
    throw new Error("تعذر تحميل أهداف مندوبي الدعاية. حاول مرة أخرى.")
  }

  for (const row of data || []) {
    const settings = parseTargetSettingsRow(row)
    if (settings) return settings
  }

  return { ...DEFAULT_PROMOTER_TARGET_SETTINGS }
}

export async function savePromoterTargetSettings(input: PromoterTargetSettings): Promise<PromoterTargetSettings> {
  const next = normalizePromoterTargetSettings(input)
  const payload: TargetSettingsPayload = {
    d: next.dailyVisits,
    w: next.workingDays,
    u: new Date().toISOString(),
  }
  const message = `${SETTINGS_PREFIX}${JSON.stringify(payload)}`

  const { data: existingRows, error: readError } = await supabase
    .from("notifications")
    .select("id")
    .eq("type", PROMOTER_TARGETS_TYPE)

  if (readError) {
    console.error("[v0] Error reading promoter target settings:", readError)
    throw new Error("تعذر حفظ أهداف مندوبي الدعاية. حاول مرة أخرى.")
  }

  if (existingRows && existingRows.length > 0) {
    const { error } = await supabase
      .from("notifications")
      .update({ message })
      .eq("type", PROMOTER_TARGETS_TYPE)

    if (error) {
      console.error("[v0] Error updating promoter target settings:", error)
      throw new Error("تعذر حفظ أهداف مندوبي الدعاية. حاول مرة أخرى.")
    }
    return next
  }

  const { error } = await supabase.from("notifications").insert({
    type: PROMOTER_TARGETS_TYPE,
    message,
    is_read: true,
    user_id: null,
  })

  if (error) {
    console.error("[v0] Error creating promoter target settings:", error)
    throw new Error("تعذر حفظ أهداف مندوبي الدعاية. حاول مرة أخرى.")
  }

  return next
}

export interface PromoterTargetRow {
  key: string
  name: string
  phone: string
  achieved: number
  target: number
  reached: boolean
  // Portion of achieved that comes from approved leave / field assignment requests.
  credit?: number
}

export function getVisitUnit(count: number): string {
  if (count === 2) return "زيارتين"
  if (count >= 3 && count <= 10) return "زيارات"
  return "زيارة"
}

export function formatVisitTarget(count: number): string {
  if (count === 1) return "زيارة واحدة"
  if (count === 2) return "زيارتان"
  return `${count} ${getVisitUnit(count)}`
}

export function buildPromoterReminderText(row: PromoterTargetRow, period: PromoterTargetPeriod): string {
  const { targetLabel } = getPromoterTargetPeriodMeta(period)
  const remaining = Math.max(0, row.target - row.achieved)
  return [
    `مرحباً ${row.name}،`,
    `تذكير بمتابعة زيارات الدعاية — ${targetLabel}:`,
    `المنجز: ${row.achieved} من ${row.target} ${getVisitUnit(row.target)}`,
    remaining > 0 ? `المتبقي: ${formatVisitTarget(remaining)} لإكمال الهدف.` : "تم إكمال الهدف، شكراً لجهودك.",
    "يرجى تسجيل زياراتك من صفحة مندوبي الدعاية.",
  ].join("\n")
}

export function buildPromotersGroupReminderText(
  rows: PromoterTargetRow[],
  period: PromoterTargetPeriod,
  target: number,
): string {
  const { targetLabel } = getPromoterTargetPeriodMeta(period)
  const lines = [
    `تذكير بزيارات الدعاية — ${targetLabel} (${formatVisitTarget(target)})`,
    "المندوبون المقصّرون حتى الآن:",
    ...rows.map((row) => `• ${row.name}: ${row.achieved}/${row.target} (متبقي ${Math.max(0, row.target - row.achieved)})`),
    "يرجى إكمال الزيارات المتبقية وتسجيلها من صفحة مندوبي الدعاية.",
  ]
  return lines.join("\n")
}

export function buildPromoterTargetWhatsAppUrl(phone: string, text: string): string {
  const number = toWhatsAppNumber(phone)
  const query = `text=${encodeURIComponent(text.trim())}`
  return number ? `https://wa.me/${number}?${query}` : `https://wa.me/?${query}`
}

const CSV_HEADERS = ["الفترة", "الحالة", "اسم المندوب", "الهاتف", "المنجز", "المستهدف", "المتبقي"]

export interface PromoterTargetCsvSection {
  period: PromoterTargetPeriod
  rows: PromoterTargetRow[]
}

function toCsvCell(value: string | number): string {
  if (typeof value === "number") return String(value)
  const normalized = value.replace(/\r?\n/g, " ").trim()
  // Prevent spreadsheet apps from evaluating cell text as a formula.
  const guarded = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized
  return `"${guarded.replace(/"/g, '""')}"`
}

export function buildPromoterTargetsCsv(sections: PromoterTargetCsvSection[]): string {
  const rows = sections.flatMap((section) => {
    const { label } = getPromoterTargetPeriodMeta(section.period)
    return section.rows.map((row) => [
      label,
      row.reached ? "وصل" : "مقصّر",
      row.name,
      row.phone,
      row.achieved,
      row.target,
      Math.max(0, row.target - row.achieved),
    ])
  })
  const lines = [CSV_HEADERS, ...rows].map((cells) => cells.map(toCsvCell).join(","))
  // The BOM keeps Arabic text readable when the file is opened in Excel.
  return `\uFEFF${lines.join("\r\n")}`
}

export function downloadPromoterTargetsCsv(sections: PromoterTargetCsvSection[], fileName: string): void {
  const blob = new Blob([buildPromoterTargetsCsv(sections)], { type: "text/csv;charset=utf-8;" })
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
