import { supabase } from "./supabase-client"
import { toWhatsAppNumber } from "./phone"
import { PROMOTER_TARGETS_TYPE } from "./promoter-visits"

export type PromoterTargetPeriod = "daily" | "weekly" | "monthly"

export interface PromoterTargetSettings {
  dailyVisits: number
  workingDays: number
  // Manual overrides for the auto-calculated weekly and monthly targets.
  weeklyOverride: number | null
  monthlyOverride: number | null
}

export const DEFAULT_PROMOTER_TARGET_SETTINGS: PromoterTargetSettings = {
  dailyVisits: 5,
  workingDays: 25,
  weeklyOverride: null,
  monthlyOverride: null,
}

export const PROMOTER_TARGET_WEEKLY_MULTIPLIER = 6
export const MIN_DAILY_VISITS = 1
export const MAX_DAILY_VISITS = 100
export const MIN_WORKING_DAYS = 1
export const MAX_WORKING_DAYS = 31
export const MIN_PERIOD_TARGET = 1
export const MAX_PERIOD_TARGET = 10000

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

export function clampPeriodTarget(value: unknown): number {
  return clampInteger(value, MIN_PERIOD_TARGET, MAX_PERIOD_TARGET, MIN_PERIOD_TARGET)
}

export interface PromoterTargetValues {
  daily: number
  weekly: number
  monthly: number
  weeklyAuto: number
  monthlyAuto: number
  weeklyIsManual: boolean
  monthlyIsManual: boolean
}

export function getPromoterTargetValues(settings: PromoterTargetSettings): PromoterTargetValues {
  const daily = clampDailyVisits(settings?.dailyVisits)
  const workingDays = clampWorkingDays(settings?.workingDays)
  const weeklyAuto = daily * PROMOTER_TARGET_WEEKLY_MULTIPLIER
  const monthlyAuto = daily * workingDays
  const weeklyIsManual = settings?.weeklyOverride !== null && settings?.weeklyOverride !== undefined
  const monthlyIsManual = settings?.monthlyOverride !== null && settings?.monthlyOverride !== undefined
  return {
    daily,
    weeklyAuto,
    monthlyAuto,
    weekly: weeklyIsManual ? clampPeriodTarget(settings.weeklyOverride) : weeklyAuto,
    monthly: monthlyIsManual ? clampPeriodTarget(settings.monthlyOverride) : monthlyAuto,
    weeklyIsManual,
    monthlyIsManual,
  }
}

export function normalizePromoterTargetSettings(input: Partial<PromoterTargetSettings> | null | undefined): PromoterTargetSettings {
  const dailyVisits = clampDailyVisits(input?.dailyVisits)
  const workingDays = clampWorkingDays(input?.workingDays)
  const weeklyAuto = dailyVisits * PROMOTER_TARGET_WEEKLY_MULTIPLIER
  const monthlyAuto = dailyVisits * workingDays

  const rawWeekly = input?.weeklyOverride
  const rawMonthly = input?.monthlyOverride
  const weeklyOverride =
    rawWeekly === null || rawWeekly === undefined
      ? null
      : clampPeriodTarget(rawWeekly) === weeklyAuto
        ? null
        : clampPeriodTarget(rawWeekly)
  const monthlyOverride =
    rawMonthly === null || rawMonthly === undefined
      ? null
      : clampPeriodTarget(rawMonthly) === monthlyAuto
        ? null
        : clampPeriodTarget(rawMonthly)

  return { dailyVisits, workingDays, weeklyOverride, monthlyOverride }
}

const SETTINGS_PREFIX = "PT1:"

interface TargetSettingsPayload {
  d: number
  w: number
  wo: number | null
  mo: number | null
  u: string
}

function parseTargetSettingsRow(row: { message: string | null }): PromoterTargetSettings | null {
  if (!row.message?.startsWith(SETTINGS_PREFIX)) return null
  try {
    const payload = JSON.parse(row.message.slice(SETTINGS_PREFIX.length)) as Partial<TargetSettingsPayload>
    return normalizePromoterTargetSettings({
      dailyVisits: payload.d,
      workingDays: payload.w,
      weeklyOverride: payload.wo ?? null,
      monthlyOverride: payload.mo ?? null,
    })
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
    wo: next.weeklyOverride,
    mo: next.monthlyOverride,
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
}

function getVisitUnit(count: number): string {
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
