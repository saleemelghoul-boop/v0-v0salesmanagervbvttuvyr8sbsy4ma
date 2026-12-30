import { supabase } from "./supabase-client"
import { isValidPhoneDigits, normalizePhone } from "./phone"

// No dedicated tables are available in the current database, so promoter visits
// use the existing notifications log with their own non-display type. They are
// excluded from the app's regular notification feeds.
export const PROMOTER_VISIT_TYPE = "promoter_visit"
const PAYLOAD_PREFIX = "PV1:"
const IDENTITY_STORAGE_KEY = "foramen_promoter_identity"
const MAX_NAME_LENGTH = 100
const MAX_NOTE_LENGTH = 500

export type PromoterPeriod = "daily" | "weekly" | "monthly" | "yearly"

export interface PromoterIdentity {
  name: string
  phone: string
}

export interface PromoterVisit {
  id: string
  promoterName: string
  promoterPhone: string
  latitude: number
  longitude: number
  accuracy: number | null
  note: string
  visitedAt: string
}

interface VisitPayload {
  n: string
  p: string
  lat: number
  lng: number
  acc: number | null
  note: string
  at: string
}

function cleanName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH) : ""
}

function cleanNote(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_NOTE_LENGTH) : ""
}

function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
}

function toIsoDate(value: unknown, fallback?: string | null): string | null {
  if (typeof value === "string") {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  if (fallback) {
    const parsed = new Date(fallback)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  return null
}

function encodePayload(payload: VisitPayload): string {
  return `${PAYLOAD_PREFIX}${JSON.stringify(payload)}`
}

function parseVisitRow(row: { id: string; message: string | null; created_at?: string | null }): PromoterVisit | null {
  if (!row.message?.startsWith(PAYLOAD_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(PAYLOAD_PREFIX.length)) as Partial<VisitPayload>
    const latitude = Number(payload.lat)
    const longitude = Number(payload.lng)
    const promoterName = cleanName(payload.n)
    const visitedAt = toIsoDate(payload.at, row.created_at)

    if (
      !promoterName ||
      !visitedAt ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      return null
    }

    const accuracy = Number(payload.acc)

    return {
      id: row.id,
      promoterName,
      promoterPhone: typeof payload.p === "string" ? normalizePhone(payload.p) : "",
      latitude,
      longitude,
      accuracy: Number.isFinite(accuracy) && accuracy > 0 ? accuracy : null,
      note: cleanNote(payload.note),
      visitedAt,
    }
  } catch {
    return null
  }
}

export async function getPromoterVisits(limit = 3000): Promise<PromoterVisit[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 3000, 1), 5000)
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_VISIT_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (error) {
    console.error("[v0] Error loading promoter visits:", error)
    throw new Error("تعذر تحميل زيارات مندوبي الدعاية. حاول مرة أخرى.")
  }

  return (data || [])
    .map((row) => parseVisitRow(row))
    .filter((visit): visit is PromoterVisit => visit !== null)
    .sort((a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime())
}

export async function createPromoterVisit(input: {
  promoterName: string
  promoterPhone: string
  latitude: number
  longitude: number
  accuracy?: number | null
  note?: string
  visitedAt?: string
}): Promise<PromoterVisit> {
  const promoterName = cleanName(input.promoterName)
  const promoterPhone = normalizePhone(input.promoterPhone)
  const note = cleanNote(input.note)
  const visitedAt = toIsoDate(input.visitedAt) || new Date().toISOString()
  const accuracy =
    typeof input.accuracy === "number" && Number.isFinite(input.accuracy) && input.accuracy > 0
      ? Math.round(input.accuracy * 10) / 10
      : null

  if (promoterName.length < 2) {
    throw new Error("اسم المندوب غير صالح.")
  }
  if (!isValidPhoneDigits(promoterPhone)) {
    throw new Error("رقم الهاتف غير صالح.")
  }
  if (
    !Number.isFinite(input.latitude) ||
    !Number.isFinite(input.longitude) ||
    Math.abs(input.latitude) > 90 ||
    Math.abs(input.longitude) > 180
  ) {
    throw new Error("إحداثيات الموقع غير صالحة.")
  }

  const payload: VisitPayload = {
    n: promoterName,
    p: promoterPhone,
    lat: Number(input.latitude.toFixed(7)),
    lng: Number(input.longitude.toFixed(7)),
    acc: accuracy,
    note,
    at: visitedAt,
  }

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      type: PROMOTER_VISIT_TYPE,
      message: encodePayload(payload),
      is_read: true,
      user_id: null,
    })
    .select("id, message, created_at")
    .single()

  if (error || !data) {
    console.error("[v0] Error creating promoter visit:", error)
    throw new Error("تعذر تسجيل الزيارة. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.")
  }

  const visit = parseVisitRow(data)
  if (!visit) {
    throw new Error("تعذر حفظ بيانات الزيارة.")
  }

  return visit
}

export async function updatePromoterVisitNote(
  visitId: string,
  promoterPhone: string,
  note: string,
): Promise<PromoterVisit> {
  const clean = cleanNote(note)
  const { data: existing, error: readError } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("id", visitId)
    .eq("type", PROMOTER_VISIT_TYPE)
    .maybeSingle()

  if (readError || !existing) {
    console.error("[v0] Error reading promoter visit for note update:", readError)
    throw new Error("تعذر العثور على الزيارة.")
  }

  const visit = parseVisitRow(existing)
  if (!visit || normalizePhone(visit.promoterPhone) !== normalizePhone(promoterPhone)) {
    throw new Error("لا يمكنك تعديل ملاحظات زيارة مندوب آخر.")
  }

  const payload: VisitPayload = {
    n: visit.promoterName,
    p: visit.promoterPhone,
    lat: visit.latitude,
    lng: visit.longitude,
    acc: visit.accuracy,
    note: clean,
    at: visit.visitedAt,
  }

  const { data, error } = await supabase
    .from("notifications")
    .update({ message: encodePayload(payload) })
    .eq("id", visitId)
    .eq("type", PROMOTER_VISIT_TYPE)
    .select("id, message, created_at")
    .single()

  if (error || !data) {
    console.error("[v0] Error updating promoter visit note:", error)
    throw new Error("تعذر حفظ الملاحظة. حاول مرة أخرى.")
  }

  const updated = parseVisitRow(data)
  if (!updated) {
    throw new Error("تعذر حفظ الملاحظة.")
  }

  return updated
}

export function getPromoterKey(visit: Pick<PromoterVisit, "promoterName" | "promoterPhone">): string {
  const digits = normalizePhone(visit.promoterPhone)
  return digits ? `phone:${digits}` : `name:${normalizeName(visit.promoterName)}`
}

export async function findPromoter(identifier: string): Promise<PromoterIdentity | null> {
  const trimmed = identifier.trim()
  if (!trimmed) return null

  const visits = await getPromoterVisits(5000)
  if (visits.length === 0) return null

  const digits = normalizePhone(trimmed)
  if (digits.length >= 7 && /^[\d\s+\-()٠-٩۰-۹]+$/.test(trimmed)) {
    const byPhone = visits.find((visit) => visit.promoterPhone && normalizePhone(visit.promoterPhone) === digits)
    if (byPhone) {
      return { name: byPhone.promoterName, phone: byPhone.promoterPhone }
    }
  }

  const wantedName = normalizeName(trimmed)
  const byName = visits.find((visit) => normalizeName(visit.promoterName) === wantedName)
  if (byName) {
    return { name: byName.promoterName, phone: byName.promoterPhone }
  }

  return null
}

export function loadStoredPromoterIdentity(): PromoterIdentity | null {
  try {
    const raw = window.localStorage.getItem(IDENTITY_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PromoterIdentity>
    const name = cleanName(parsed.name)
    const phone = normalizePhone(parsed.phone || "")
    if (name.length < 2 || !isValidPhoneDigits(phone)) return null
    return { name, phone }
  } catch {
    return null
  }
}

export function saveStoredPromoterIdentity(identity: PromoterIdentity): void {
  try {
    window.localStorage.setItem(
      IDENTITY_STORAGE_KEY,
      JSON.stringify({ name: cleanName(identity.name), phone: normalizePhone(identity.phone) }),
    )
  } catch {
    // The visit flow still works for this session when storage is unavailable.
  }
}

export function clearStoredPromoterIdentity(): void {
  try {
    window.localStorage.removeItem(IDENTITY_STORAGE_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}

export function getVisitMapUrl(visit: Pick<PromoterVisit, "latitude" | "longitude">): string {
  return `https://maps.google.com/?q=${visit.latitude},${visit.longitude}`
}

export function formatVisitDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso

  try {
    return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

export function formatVisitDay(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso

  try {
    return new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date)
  } catch {
    return date.toLocaleDateString()
  }
}

export function buildPromoterWhatsAppUrl(visit: PromoterVisit, noteOverride?: string): string {
  const note = cleanNote(noteOverride ?? visit.note)
  const lines = [
    "زيارة دعاية",
    `المندوب: ${visit.promoterName}`,
    `الموقع: ${getVisitMapUrl(visit)}`,
    `الوقت: ${formatVisitDateTime(visit.visitedAt)}`,
  ]
  if (note) lines.push(`ملاحظة: ${note}`)
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`
}

export function getPeriodBounds(period: PromoterPeriod, now = new Date()): { start: Date; end: Date } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  if (period === "weekly") {
    // Weeks start on Saturday in Iraq.
    const daysSinceSaturday = (start.getDay() + 1) % 7
    start.setDate(start.getDate() - daysSinceSaturday)
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    return { start, end }
  }

  if (period === "monthly") {
    start.setDate(1)
    return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 1) }
  }

  if (period === "yearly") {
    start.setMonth(0, 1)
    return { start, end: new Date(start.getFullYear() + 1, 0, 1) }
  }

  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

export function isVisitInPeriod(visitedAt: string, period: PromoterPeriod, now = new Date()): boolean {
  const time = new Date(visitedAt).getTime()
  if (Number.isNaN(time)) return false
  const { start, end } = getPeriodBounds(period, now)
  return time >= start.getTime() && time < end.getTime()
}
