import { supabase, supabaseAnonKey, supabaseUrl } from "./supabase-client"
import { isValidPhoneDigits, normalizePhone } from "./phone"
import { hashPassword, verifyPassword } from "./password"

// No dedicated tables are available in the current database, so promoter data
// uses the existing notifications log with its own non-display types. They are
// excluded from the app's regular notification feeds.
export const PROMOTER_VISIT_TYPE = "promoter_visit"
// Visit statistics live in their own append-only rows so removing a visit report
// from the reports list can never reduce the promoter's counted visits.
export const PROMOTER_VISIT_STAT_TYPE = "promoter_visit_stat"
export const PROMOTER_PROFILE_TYPE = "promoter_profile"
export const PROMOTER_SETTINGS_TYPE = "promoter_settings"
// Silent page-open, submit and last-activity trail for the promoter page.
export const PROMOTER_ACTIVITY_TYPE = "promoter_activity"
// Hidden alert keys are stored so deleted duplicate alerts never reappear from saved visits.
export const PROMOTER_ALERT_DISMISSAL_TYPE = "promoter_alert_dismissal"
// Ready-to-send WhatsApp reminder cards for promoter reps, kept out of regular notification feeds.
export const PROMOTER_WHATSAPP_TYPE = "promoter_whatsapp_schedule"
// Daily/weekly/monthly visit target settings for promoter reps only.
export const PROMOTER_TARGETS_TYPE = "promoter_target_settings"
// Leave requests submitted by promoter reps from the visit card.
export const PROMOTER_LEAVE_TYPE = "promoter_leave_request"
// Internal text-room messages for medical promotion reps.
export const PROMOTER_CHAT_MESSAGE_TYPE = "promoter_chat_message"
// One durable internal decision notice per leave request, keyed by a stable notification id.
export const PROMOTER_DECISION_NOTIFICATION_TYPE = "promoter_decision_notification"
export const PROMOTER_NOTIFICATION_TYPES = [
  PROMOTER_VISIT_TYPE,
  PROMOTER_VISIT_STAT_TYPE,
  PROMOTER_PROFILE_TYPE,
  PROMOTER_SETTINGS_TYPE,
  PROMOTER_ACTIVITY_TYPE,
  PROMOTER_ALERT_DISMISSAL_TYPE,
  PROMOTER_WHATSAPP_TYPE,
  PROMOTER_TARGETS_TYPE,
  PROMOTER_LEAVE_TYPE,
  PROMOTER_CHAT_MESSAGE_TYPE,
  PROMOTER_DECISION_NOTIFICATION_TYPE,
] as const
const PAYLOAD_PREFIX = "PV1:"
const PROFILE_PREFIX = "PP1:"
const SETTINGS_PREFIX = "PS1:"
const ACTIVITY_PREFIX = "PA1:"
const DISMISSAL_PREFIX = "PD1:"
const LEAVE_PREFIX = "PL1:"
const DECISION_NOTIFICATION_PREFIX = "PN1:"
const MAX_LEAVE_DAYS = 365
const MAX_RECORD_ID_LENGTH = 160
const MAX_ALERT_KEY_LENGTH = 220
const ALERT_KEY_PATTERN = /^[^\s:]{1,160}:(out_of_range|quick_pass|duplicate)$/
const IDENTITY_STORAGE_KEY = "foramen_promoter_identity"
const MAX_NAME_LENGTH = 100
const MAX_NOTE_LENGTH = 500
const MAX_CENTER_LENGTH = 120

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
  centerName: string
  // Reports can be removed from the reports list without touching the visit itself,
  // so the promoter's actual visit count never goes down.
  reportHidden: boolean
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
  c?: string
  d?: boolean
  // Set on statistics rows to point back at the original visit id.
  v?: string
}

export type PromoterRequestKind = "leave" | "assignment"
export type PromoterRequestStatus = "pending" | "approved" | "rejected"

// Approved requests credit this many visits per approved day toward the target.
export const PROMOTER_APPROVED_DAY_VISIT_CREDIT = 5

export interface PromoterLeaveRequest {
  id: string
  promoterName: string
  promoterPhone: string
  kind: PromoterRequestKind
  days: number
  reason: string
  status: PromoterRequestStatus
  requestedAt: string
  reviewedAt: string | null
  // The promoter dismissed the decision banner for this request.
  acknowledged: boolean
  rejectionReason: string
  notificationRead: boolean
}

interface LeavePayload {
  n: string
  p: string
  d: number
  r: string
  at: string
  k?: PromoterRequestKind
  st?: PromoterRequestStatus
  rv?: string
  rejectionReason?: string
  rejection_reason?: string
  reason?: string
  notes?: string
  // The promoter dismissed the decision banner for this request.
  ak?: boolean
  // Archived requests stay in storage for audit but are excluded from lists, targets and stats.
  ar?: boolean
}

interface PromoterDecisionNotificationPayload {
  requestId: string
  promoterName: string
  promoterPhone: string
  kind: PromoterRequestKind
  days: number
  status: Exclude<PromoterRequestStatus, "pending">
  rejectionReason: string
  rejection_reason?: string
  reason?: string
  notes?: string
  reviewedAt: string
}

export interface PromoterProfile {
  id: string
  key: string
  name: string
  phone: string
  suspended: boolean
  hasAccessCode: boolean
  accessCodeHash: string | null
  createdAt: string
  updatedAt: string
}

export interface PromoterSettings {
  paused: boolean
}

export type PromoterTarget = Pick<PromoterProfile, "key" | "name" | "phone">

export interface PromoterAccessState {
  exists: boolean
  suspended: boolean
  hasAccessCode: boolean
  paused: boolean
}

interface ProfilePayload {
  k: string
  n: string
  p: string
  c: string | null
  s: boolean
  at: string
  u: string
}

interface SettingsPayload {
  paused: boolean
  u: string
}

export interface PromoterActivityPosition {
  latitude: number
  longitude: number
  accuracy: number | null
}

export interface PromoterActivityLog {
  id: string
  promoterKey: string
  promoterName: string
  promoterPhone: string
  openedAt: string
  openPosition: PromoterActivityPosition | null
  submittedAt: string | null
  submitPosition: PromoterActivityPosition | null
  lastActivityAt: string
}

export interface PromoterChatMessage {
  id: string
  promoterName: string
  text: string
  createdAt: string
  isRead: boolean
}

interface ActivityPositionPayload {
  lat: number
  lng: number
  acc: number | null
}

interface ActivitySubmissionPayload {
  at: string
  lat?: number
  lng?: number
  acc?: number | null
}

interface ActivityPayload {
  o: string
  n?: string
  p?: string
  op?: ActivityPositionPayload
  s?: ActivitySubmissionPayload
  la: string
}

export interface PromoterActivityHandle {
  id: string
  setOpenPosition(position: PromoterActivityPosition): Promise<void>
  markSubmitted(input: { submittedAt: string; position: PromoterActivityPosition }): Promise<void>
  touch(at?: string): Promise<void>
  flush(at?: string): void
}

export interface PromoterAlertDismissalTarget {
  visitId: string
  alertKinds: string[]
  activityId: string | null
}

export interface PromoterAlertDismissalResult {
  dismissedKeys: string[]
  dismissedVisitIds: string[]
  deletedActivityIds: string[]
  failedActivityIds: string[]
  failedVisitIds: string[]
}

export const EMPTY_PROMOTER_ALERT_DISMISSAL_RESULT: PromoterAlertDismissalResult = {
  dismissedKeys: [],
  dismissedVisitIds: [],
  deletedActivityIds: [],
  failedActivityIds: [],
  failedVisitIds: [],
}

interface DismissalPayload {
  k: string[]
  at: string
}

function cleanName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH) : ""
}

function cleanNote(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_NOTE_LENGTH) : ""
}

function cleanRejectionReason(...values: unknown[]): string {
  for (const value of values) {
    const cleaned = cleanNote(value)
    if (cleaned) return cleaned
  }
  return ""
}

function cleanCenterName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, MAX_CENTER_LENGTH) : ""
}

function toVisitPayload(visit: PromoterVisit): VisitPayload {
  return {
    n: visit.promoterName,
    p: visit.promoterPhone,
    lat: visit.latitude,
    lng: visit.longitude,
    acc: visit.accuracy,
    note: visit.note,
    at: visit.visitedAt,
    c: visit.centerName || undefined,
    d: visit.reportHidden || undefined,
  }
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

function getIdentityKey(identity: { name: string; phone?: string }): string {
  const digits = normalizePhone(identity.phone || "")
  return digits ? `phone:${digits}` : `name:${normalizeName(identity.name || "")}`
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
      id: typeof payload.v === "string" && payload.v ? payload.v : row.id,
      promoterName,
      promoterPhone: typeof payload.p === "string" ? normalizePhone(payload.p) : "",
      latitude,
      longitude,
      accuracy: Number.isFinite(accuracy) && accuracy > 0 ? accuracy : null,
      note: cleanNote(payload.note),
      centerName: cleanCenterName(payload.c),
      reportHidden: payload.d === true,
      visitedAt,
    }
  } catch {
    return null
  }
}

function parseLeaveRow(row: { id: string; message: string | null; created_at?: string | null }): PromoterLeaveRequest | null {
  if (!row.message?.startsWith(LEAVE_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(LEAVE_PREFIX.length)) as Partial<LeavePayload>
    if (payload.ar === true) return null
    const promoterName = cleanName(payload.n)
    const promoterPhone = typeof payload.p === "string" ? normalizePhone(payload.p) : ""
    const days = Number(payload.d)
    const requestedAt = toIsoDate(payload.at, row.created_at)

    if (promoterName.length < 2 || !isValidPhoneDigits(promoterPhone)) return null
    if (!Number.isInteger(days) || days < 1 || days > MAX_LEAVE_DAYS) return null

    const kind: PromoterRequestKind = payload.k === "assignment" ? "assignment" : "leave"
    const status: PromoterRequestStatus =
      payload.st === "approved" || payload.st === "rejected" ? payload.st : "pending"

    return {
      id: row.id,
      promoterName,
      promoterPhone,
      kind,
      days,
      reason: cleanNote(payload.r),
      status,
      requestedAt: requestedAt || new Date().toISOString(),
      reviewedAt: status === "pending" ? null : toIsoDate(payload.rv, row.created_at),
      acknowledged: payload.ak === true,
      rejectionReason:
        status === "rejected"
          ? cleanRejectionReason(payload.rejectionReason, payload.rejection_reason, payload.reason, payload.notes)
          : "",
      notificationRead: true,
    }
  } catch {
    return null
  }
}

function getPromoterDecisionNotificationId(requestId: string): string {
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35]
  const hex = seeds
    .map((seed) => {
      let hash = seed
      for (let index = 0; index < requestId.length; index += 1) {
        hash = Math.imul(hash ^ requestId.charCodeAt(index), 16777619)
      }
      return (hash >>> 0).toString(16).padStart(8, "0")
    })
    .join("")
  const versioned = `${hex.slice(0, 12)}5${hex.slice(13, 16)}`
  const variant = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  const value = `${versioned}${variant}${hex.slice(17)}`
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`
}

function parsePromoterDecisionNotification(row: {
  id: string
  message: string | null
  is_read?: boolean | null
  created_at?: string | null
}): PromoterLeaveRequest | null {
  if (!row.message?.startsWith(DECISION_NOTIFICATION_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(DECISION_NOTIFICATION_PREFIX.length)) as Partial<
      PromoterDecisionNotificationPayload
    >
    const promoterName = cleanName(payload.promoterName)
    const promoterPhone = normalizePhone(payload.promoterPhone || "")
    const days = Number(payload.days)
    const reviewedAt = toIsoDate(payload.reviewedAt, row.created_at)
    if (
      !payload.requestId ||
      promoterName.length < 2 ||
      !isValidPhoneDigits(promoterPhone) ||
      !Number.isInteger(days) ||
      days < 1 ||
      days > MAX_LEAVE_DAYS ||
      (payload.status !== "approved" && payload.status !== "rejected") ||
      !reviewedAt
    ) {
      return null
    }

    return {
      id: payload.requestId,
      promoterName,
      promoterPhone,
      kind: payload.kind === "assignment" ? "assignment" : "leave",
      days,
      reason: "",
      status: payload.status,
      requestedAt: reviewedAt,
      reviewedAt,
      acknowledged: true,
      rejectionReason:
        payload.status === "rejected"
          ? cleanRejectionReason(payload.rejectionReason, payload.rejection_reason, payload.reason, payload.notes)
          : "",
      notificationRead: row.is_read === true,
    }
  } catch {
    return null
  }
}

async function getPromoterDecisionNotifications(limit = 5000, promoterPhone?: string): Promise<PromoterLeaveRequest[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 5000, 1), 5000)
  let query = supabase
    .from("notifications")
    .select("id, message, is_read, created_at")
    .eq("type", PROMOTER_DECISION_NOTIFICATION_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  const normalizedPhone = promoterPhone ? normalizePhone(promoterPhone) : ""
  if (normalizedPhone) {
    const phoneFilter = `%${JSON.stringify({ promoterPhone: normalizedPhone }).slice(1, -1)}%`
    query = query.like("message", phoneFilter)
  }

  const { data, error } = await query
  if (error) {
    console.error("[v0] Error loading promoter decision notifications:", error)
    throw new Error("تعذر تحميل إشعارات قرارات المندوب. حاول مرة أخرى.")
  }

  return (data || [])
    .map((row) => parsePromoterDecisionNotification(row))
    .filter((notice): notice is PromoterLeaveRequest => notice !== null)
}

async function persistPromoterDecisionNotification(
  request: PromoterLeaveRequest,
  status: Exclude<PromoterRequestStatus, "pending">,
  rejectionReason: string,
  reviewedAt: string,
  onlyIfMissing = false,
): Promise<void> {
  const id = getPromoterDecisionNotificationId(request.id)
  if (onlyIfMissing) {
    const { data: existing, error: readError } = await supabase
      .from("notifications")
      .select("id")
      .eq("id", id)
      .eq("type", PROMOTER_DECISION_NOTIFICATION_TYPE)
      .maybeSingle()

    if (readError) throw readError
    if (existing) return
  }

  const payload: PromoterDecisionNotificationPayload = {
    requestId: request.id,
    promoterName: request.promoterName,
    promoterPhone: request.promoterPhone,
    kind: request.kind,
    days: request.days,
    status,
    rejectionReason: status === "rejected" ? cleanNote(rejectionReason) : "",
    reviewedAt,
  }
  const { error } = await supabase.from("notifications").upsert(
    {
      id,
      type: PROMOTER_DECISION_NOTIFICATION_TYPE,
      message: `${DECISION_NOTIFICATION_PREFIX}${JSON.stringify(payload)}`,
      is_read: false,
      user_id: null,
    },
    { onConflict: "id" },
  )
  if (error) {
    console.error("[v0] Error saving promoter decision notification:", error)
    throw new Error("تعذر حفظ إشعار القرار للمندوب. حاول مرة أخرى.")
  }
}

function attachPromoterDecisionNotifications(
  requests: PromoterLeaveRequest[],
  notifications: PromoterLeaveRequest[],
): PromoterLeaveRequest[] {
  const byRequestId = new Map(notifications.map((notification) => [notification.id, notification]))
  return requests.map((request) => {
    const notification = byRequestId.get(request.id)
    return notification
      ? {
          ...request,
          rejectionReason: notification.rejectionReason || request.rejectionReason,
          notificationRead: notification.notificationRead,
        }
      : request
  })
}

function encodeProfileMessage(profile: {
  key: string
  name: string
  phone: string
  accessCodeHash: string | null
  suspended: boolean
  createdAt: string
  updatedAt: string
}): string {
  const payload: ProfilePayload = {
    k: profile.key,
    n: cleanName(profile.name),
    p: normalizePhone(profile.phone),
    c: profile.accessCodeHash,
    s: profile.suspended,
    at: profile.createdAt,
    u: profile.updatedAt,
  }
  return `${PROFILE_PREFIX}${JSON.stringify(payload)}`
}

function parseProfileRow(row: { id: string; message: string | null; created_at?: string | null }): PromoterProfile | null {
  if (!row.message?.startsWith(PROFILE_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(PROFILE_PREFIX.length)) as Partial<ProfilePayload>
    const name = cleanName(payload.n)
    const phone = normalizePhone(payload.p || "")
    const createdAt = toIsoDate(payload.at, row.created_at)

    if (name.length < 2 || !createdAt) return null

    const accessCodeHash = typeof payload.c === "string" && payload.c ? payload.c : null
    const updatedAt = toIsoDate(payload.u, createdAt) || createdAt

    return {
      id: row.id,
      key: typeof payload.k === "string" && payload.k ? payload.k : getIdentityKey({ name, phone }),
      name,
      phone,
      suspended: payload.s === true,
      hasAccessCode: accessCodeHash !== null,
      accessCodeHash,
      createdAt,
      updatedAt,
    }
  } catch {
    return null
  }
}

function parseSettingsRow(row: { message: string | null }): PromoterSettings | null {
  if (!row.message?.startsWith(SETTINGS_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(SETTINGS_PREFIX.length)) as Partial<SettingsPayload>
    return { paused: payload.paused === true }
  } catch {
    return null
  }
}

function encodeActivityPayload(payload: ActivityPayload): string {
  return `${ACTIVITY_PREFIX}${JSON.stringify(payload)}`
}

function toActivityPosition(position: PromoterActivityPosition): ActivityPositionPayload | null {
  const lat = Number(position.latitude)
  const lng = Number(position.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null
  }
  const acc = Number(position.accuracy)
  return {
    lat: Number(lat.toFixed(7)),
    lng: Number(lng.toFixed(7)),
    acc: Number.isFinite(acc) && acc > 0 ? Math.round(acc * 10) / 10 : null,
  }
}

function parseActivityPromoterKey(row: { message: string | null }): string | null {
  if (!row.message?.startsWith(ACTIVITY_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(ACTIVITY_PREFIX.length)) as Partial<ActivityPayload>
    const name = cleanName(payload.n)
    const phone = normalizePhone(payload.p || "")
    if (name.length < 2 && !phone) return null
    return getIdentityKey({ name, phone })
  } catch {
    return null
  }
}

function parseActivityPoint(value: unknown): PromoterActivityPosition | null {
  if (!value || typeof value !== "object") return null
  const raw = value as Partial<ActivityPositionPayload>
  const lat = Number(raw.lat)
  const lng = Number(raw.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null
  }
  const acc = Number(raw.acc)
  return {
    latitude: lat,
    longitude: lng,
    accuracy: Number.isFinite(acc) && acc > 0 ? acc : null,
  }
}

function parseActivityRow(row: {
  id: string
  message: string | null
  created_at?: string | null
}): PromoterActivityLog | null {
  if (!row.message?.startsWith(ACTIVITY_PREFIX)) return null

  try {
    const payload = JSON.parse(row.message.slice(ACTIVITY_PREFIX.length)) as Partial<ActivityPayload>
    const promoterName = cleanName(payload.n)
    const promoterPhone = normalizePhone(payload.p || "")
    if (promoterName.length < 2 && !promoterPhone) return null

    const openedAt = toIsoDate(payload.o, row.created_at)
    const lastActivityAt = toIsoDate(payload.la, openedAt || row.created_at)
    if (!openedAt || !lastActivityAt) return null

    const submission = payload.s && typeof payload.s === "object" ? payload.s : null
    return {
      id: row.id,
      promoterKey: getIdentityKey({ name: promoterName, phone: promoterPhone }),
      promoterName,
      promoterPhone,
      openedAt,
      openPosition: parseActivityPoint(payload.op),
      submittedAt: submission ? toIsoDate(submission.at, openedAt) : null,
      submitPosition: submission ? parseActivityPoint(submission) : null,
      lastActivityAt,
    }
  } catch {
    return null
  }
}

export async function getPromoterActivityLogs(limit = 5000): Promise<PromoterActivityLog[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 5000, 1), 5000)
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_ACTIVITY_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (error) {
    console.error("[v0] Error loading promoter activity logs:", error)
    throw new Error("تعذر تحميل سجلات نشاط مندوبي الدعاية. حاول مرة أخرى.")
  }

  return (data || [])
    .map((row) => parseActivityRow(row))
    .filter((activity): activity is PromoterActivityLog => activity !== null)
}

const PROMOTER_CHAT_PREFIX = "PC1:"
const MAX_PROMOTER_CHAT_MESSAGE_LENGTH = 1000

function parsePromoterChatRow(row: {
  id: string
  message: string | null
  created_at?: string | null
  is_read?: boolean | null
}): PromoterChatMessage | null {
  if (!row.message?.startsWith(PROMOTER_CHAT_PREFIX) || !row.created_at) return null

  try {
    const payload = JSON.parse(row.message.slice(PROMOTER_CHAT_PREFIX.length)) as { n?: unknown; t?: unknown }
    const promoterName = cleanName(payload.n)
    const text = typeof payload.t === "string" ? payload.t.trim().slice(0, MAX_PROMOTER_CHAT_MESSAGE_LENGTH) : ""
    if (!promoterName || !text) return null
    return { id: row.id, promoterName, text, createdAt: row.created_at, isRead: row.is_read === true }
  } catch {
    return null
  }
}

export async function getPromoterChatMessages(options?: { unreadOnly?: boolean; limit?: number }): Promise<PromoterChatMessage[]> {
  const requestedLimit = Math.trunc(options?.limit ?? 100)
  const safeLimit = Math.min(Math.max(requestedLimit || 100, 1), 100)
  let query = supabase
    .from("notifications")
    .select("id, message, created_at, is_read")
    .eq("type", PROMOTER_CHAT_MESSAGE_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (options?.unreadOnly) query = query.eq("is_read", false)
  const { data, error } = await query

  if (error) {
    console.error("[v0] Error loading promoter chat messages:", error)
    throw new Error("تعذر تحميل رسائل غرفة الدردشة. حاول مرة أخرى.")
  }

  return (data || [])
    .map((row) => parsePromoterChatRow(row))
    .filter((message): message is PromoterChatMessage => message !== null)
}

export async function createPromoterChatMessage(identity: PromoterIdentity, message: string): Promise<PromoterChatMessage> {
  const promoterName = cleanName(identity?.name)
  const text = typeof message === "string" ? message.trim() : ""
  if (!promoterName || !text || text.length > MAX_PROMOTER_CHAT_MESSAGE_LENGTH) {
    throw new Error("نص الرسالة غير صالح.")
  }

  const access = await getPromoterAccessState(identity)
  if (!access.exists || access.suspended) throw new Error("لا يمكن إرسال الرسالة بهذا الحساب.")

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      type: PROMOTER_CHAT_MESSAGE_TYPE,
      message: `${PROMOTER_CHAT_PREFIX}${JSON.stringify({ n: promoterName, t: text })}`,
      is_read: false,
      user_id: null,
    })
    .select("id, message, created_at, is_read")
    .single()

  if (error || !data) {
    console.error("[v0] Error creating promoter chat message:", error)
    throw new Error("تعذر إرسال الرسالة. حاول مرة أخرى.")
  }

  const parsed = parsePromoterChatRow(data)
  if (!parsed) throw new Error("تعذر قراءة الرسالة بعد إرسالها.")
  return parsed
}

export async function markPromoterChatMessageRead(messageId: string): Promise<void> {
  if (typeof messageId !== "string" || !messageId.trim() || messageId.length > MAX_RECORD_ID_LENGTH) {
    throw new Error("معرّف الرسالة غير صالح.")
  }

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", messageId)
    .eq("type", PROMOTER_CHAT_MESSAGE_TYPE)
    .eq("is_read", false)

  if (error) {
    console.error("[v0] Error marking promoter chat message read:", error)
    throw new Error("تعذر تحديث حالة الرسالة.")
  }
}

async function fetchProfileRows() {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_PROFILE_TYPE)
    .order("created_at", { ascending: true })

  if (error) {
    console.error("[v0] Error loading promoter profiles:", error)
    throw new Error("تعذر تحميل بيانات مندوبي الدعاية. حاول مرة أخرى.")
  }

  return data || []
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

function sortVisitsByDate(visits: PromoterVisit[]): PromoterVisit[] {
  return [...visits].sort((a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime())
}

async function listVisitStatRows(limit = 5000): Promise<PromoterVisit[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 5000, 1), 5000)
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_VISIT_STAT_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (error) {
    console.error("[v0] Error loading promoter visit stats:", error)
    throw new Error("تعذر تحميل إحصاءات الزيارات. حاول مرة أخرى.")
  }

  const byVisitId = new Map<string, PromoterVisit>()
  for (const row of data || []) {
    const visit = parseVisitRow(row)
    if (visit && !byVisitId.has(visit.id)) byVisitId.set(visit.id, visit)
  }

  return sortVisitsByDate(Array.from(byVisitId.values()))
}

/**
 * Returns every counted visit for the statistics panels. These rows are append-only and are
 * never removed when a visit report is deleted from the reports list.
 */
export async function getPromoterVisitStats(limit = 5000): Promise<PromoterVisit[]> {
  return listVisitStatRows(limit)
}

/**
 * Guarantees existing visit reports created before statistics rows were introduced are counted,
 * then returns the complete statistics list.
 */
export async function ensurePromoterVisitStats(reportVisits: PromoterVisit[]): Promise<PromoterVisit[]> {
  const stats = await listVisitStatRows(5000)
  const knownIds = new Set(stats.map((visit) => visit.id))
  const missing = reportVisits.filter((visit) => !knownIds.has(visit.id))

  if (missing.length === 0) return stats

  const rows = missing.map((visit) => ({
    type: PROMOTER_VISIT_STAT_TYPE,
    message: encodePayload({
      ...toVisitPayload({ ...visit, reportHidden: false }),
      v: visit.id,
    } satisfies VisitPayload),
    is_read: true,
    user_id: null,
  }))

  const merged = new Map<string, PromoterVisit>(stats.map((visit) => [visit.id, visit]))
  for (let index = 0; index < rows.length; index += 100) {
    const chunk = rows.slice(index, index + 100)
    const { data, error } = await supabase.from("notifications").insert(chunk).select("id, message, created_at")
    if (error) {
      console.error("[v0] Error backfilling promoter visit stats:", error)
      continue
    }
    for (const row of data || []) {
      const visit = parseVisitRow(row)
      if (visit && !merged.has(visit.id)) merged.set(visit.id, visit)
    }
  }

  return sortVisitsByDate(Array.from(merged.values()))
}

export async function createPromoterVisit(input: {
  promoterName: string
  promoterPhone: string
  latitude: number
  longitude: number
  accuracy?: number | null
  note?: string
  centerName: string
  visitedAt?: string
}): Promise<PromoterVisit> {
  const promoterName = cleanName(input.promoterName)
  const promoterPhone = normalizePhone(input.promoterPhone)
  const note = cleanNote(input.note)
  const centerName = cleanCenterName(input.centerName)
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
  if (centerName.length < 2) {
    throw new Error("اسم المركز غير صالح.")
  }
  if (
    !Number.isFinite(input.latitude) ||
    !Number.isFinite(input.longitude) ||
    Math.abs(input.latitude) > 90 ||
    Math.abs(input.longitude) > 180
  ) {
    throw new Error("إحداثيات الموقع غير صالحة.")
  }

  const [settings, profiles] = await Promise.all([getPromoterSettings(), getPromoterProfiles()])
  if (settings.paused) {
    throw new Error("تم إيقاف استقبال الزيارات مؤقتاً من قبل الإدارة. حاول لاحقاً.")
  }
  const profile = profiles.find((item) => item.key === getIdentityKey({ name: promoterName, phone: promoterPhone }))
  if (profile?.suspended) {
    throw new Error("تم إيقاف حسابك مؤقتاً من قبل الإدارة. تواصل مع إدارة المبيعات.")
  }

  const payload: VisitPayload = {
    n: promoterName,
    p: promoterPhone,
    lat: Number(input.latitude.toFixed(7)),
    lng: Number(input.longitude.toFixed(7)),
    acc: accuracy,
    note,
    at: visitedAt,
    c: centerName,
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

  const { error: statError } = await supabase.from("notifications").insert({
    type: PROMOTER_VISIT_STAT_TYPE,
    message: encodePayload({ ...payload, v: visit.id } satisfies VisitPayload),
    is_read: true,
    user_id: null,
  })

  if (statError) {
    console.error("[v0] Error recording promoter visit stat:", statError)
  }

  return visit
}

export async function createPromoterLeaveRequest(input: {
  promoterName: string
  promoterPhone: string
  kind?: PromoterRequestKind
  days: number
  reason?: string
  requestedAt?: string
}): Promise<PromoterLeaveRequest> {
  const promoterName = cleanName(input.promoterName)
  const promoterPhone = normalizePhone(input.promoterPhone)
  const kind: PromoterRequestKind = input.kind === "assignment" ? "assignment" : "leave"
  const reason = cleanNote(input.reason)
  const requestedAt = toIsoDate(input.requestedAt) || new Date().toISOString()
  const days = Number(input.days)

  if (promoterName.length < 2) {
    throw new Error("اسم المندوب غير صالح.")
  }
  if (!isValidPhoneDigits(promoterPhone)) {
    throw new Error("رقم الهاتف غير صالح.")
  }
  if (!Number.isInteger(days) || days < 1 || days > MAX_LEAVE_DAYS) {
    throw new Error(`عدد الأيام يجب أن يكون رقماً صحيحاً بين 1 و ${MAX_LEAVE_DAYS}.`)
  }
  if (kind === "assignment" && reason.length < 2) {
    throw new Error("سبب التكليف الميداني أو المؤتمر مطلوب.")
  }

  const profiles = await getPromoterProfiles()
  const profile = profiles.find((item) => item.key === getIdentityKey({ name: promoterName, phone: promoterPhone }))
  if (profile?.suspended) {
    throw new Error("تم إيقاف حسابك مؤقتاً من قبل الإدارة. تواصل مع إدارة المبيعات.")
  }

  const payload: LeavePayload = {
    n: promoterName,
    p: promoterPhone,
    d: days,
    r: reason,
    at: requestedAt,
    k: kind,
    st: "pending",
  }

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      type: PROMOTER_LEAVE_TYPE,
      message: `${LEAVE_PREFIX}${JSON.stringify(payload)}`,
      is_read: true,
      user_id: null,
    })
    .select("id, message, created_at")
    .single()

  if (error || !data) {
    console.error("[v0] Error creating promoter leave request:", error)
    throw new Error("تعذر إرسال الطلب. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.")
  }

  const request = parseLeaveRow(data)
  if (!request) {
    throw new Error("تعذر حفظ الطلب.")
  }

  return request
}

export async function getPromoterLeaveRequests(limit = 2000): Promise<PromoterLeaveRequest[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 2000, 1), 5000)
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_LEAVE_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (error) {
    console.error("[v0] Error loading promoter requests:", error)
    throw new Error("تعذر تحميل طلبات مندوبي الدعاية. حاول مرة أخرى.")
  }

  const requests = (data || [])
    .map((row) => parseLeaveRow(row))
    .filter((request): request is PromoterLeaveRequest => request !== null)
    .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime())
  const notifications = await getPromoterDecisionNotifications(5000)
  return attachPromoterDecisionNotifications(requests, notifications)
}

export async function reviewPromoterLeaveRequest(
  id: string,
  status: Exclude<PromoterRequestStatus, "pending">,
  rejectionReason = "",
): Promise<PromoterLeaveRequest> {
  if (typeof id !== "string" || !id || id.length > MAX_RECORD_ID_LENGTH) {
    throw new Error("معرّف الطلب غير صالح.")
  }
  if (status !== "approved" && status !== "rejected") {
    throw new Error("حالة الاعتماد غير صالحة.")
  }
  const cleanedRejectionReason = cleanNote(rejectionReason)
  if (status === "rejected" && cleanedRejectionReason.length < 2) {
    throw new Error("سبب الرفض مطلوب ويجب ألا يقل عن حرفين.")
  }

  const { data: existing, error: readError } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("id", id)
    .eq("type", PROMOTER_LEAVE_TYPE)
    .maybeSingle()

  if (readError) {
    console.error("[v0] Error reading promoter request:", readError)
    throw new Error("تعذر تحديث حالة الطلب. حاول مرة أخرى.")
  }

  const current = existing ? parseLeaveRow(existing) : null
  if (!current) {
    throw new Error("لم يتم العثور على الطلب.")
  }

  if (current.status !== "pending") {
    if (current.status !== status) {
      throw new Error("سبق اتخاذ قرار على هذا الطلب.")
    }
    const reviewedAt = current.reviewedAt ?? new Date().toISOString()
    const decisions = await getPromoterDecisionNotifications(5000, current.promoterPhone)
    const savedDecision = decisions.find((item) => item.id === current.id)
    await persistPromoterDecisionNotification(
      current,
      status,
      savedDecision?.rejectionReason ?? "",
      reviewedAt,
      true,
    )
    return attachPromoterDecisionNotifications([current], decisions)[0]
  }

  const reviewedAt = new Date().toISOString()
  await persistPromoterDecisionNotification(current, status, cleanedRejectionReason, reviewedAt)
  const payload: LeavePayload = {
    n: current.promoterName,
    p: current.promoterPhone,
    d: current.days,
    r: current.reason,
    at: current.requestedAt,
    k: current.kind,
    st: status,
    rv: reviewedAt,
  }

  const { data, error } = await supabase
    .from("notifications")
    .update({ message: `${LEAVE_PREFIX}${JSON.stringify(payload)}` })
    .eq("id", id)
    .eq("type", PROMOTER_LEAVE_TYPE)
    .select("id, message, created_at")
    .maybeSingle()

  if (error || !data) {
    console.error("[v0] Error reviewing promoter request:", error)
    throw new Error("تعذر تحديث حالة الطلب. حاول مرة أخرى.")
  }

  const updated = parseLeaveRow(data)
  if (!updated) {
    throw new Error("تعذر حفظ حالة الطلب.")
  }

  return {
    ...updated,
    rejectionReason: status === "rejected" ? cleanedRejectionReason : "",
    notificationRead: false,
  }
}

export async function archivePromoterLeaveRequest(id: string): Promise<void> {
  if (typeof id !== "string" || !id || id.length > MAX_RECORD_ID_LENGTH) {
    throw new Error("معرّف الطلب غير صالح.")
  }

  const { data: existing, error: readError } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("id", id)
    .eq("type", PROMOTER_LEAVE_TYPE)
    .maybeSingle()

  if (readError) {
    console.error("[v0] Error reading promoter request:", readError)
    throw new Error("تعذر أرشفة الطلب. حاول مرة أخرى.")
  }

  const current = existing ? parseLeaveRow(existing) : null
  if (!current) {
    throw new Error("لم يتم العثور على الطلب.")
  }

  const payload: LeavePayload = {
    n: current.promoterName,
    p: current.promoterPhone,
    d: current.days,
    r: current.reason,
    at: current.requestedAt,
    k: current.kind,
    st: current.status,
    rv: current.reviewedAt ?? undefined,
    ak: current.acknowledged || undefined,
    ar: true,
  }

  const { error } = await supabase
    .from("notifications")
    .update({ message: `${LEAVE_PREFIX}${JSON.stringify(payload)}` })
    .eq("id", id)
    .eq("type", PROMOTER_LEAVE_TYPE)

  if (error) {
    console.error("[v0] Error archiving promoter request:", error)
    throw new Error("تعذر أرشفة الطلب. حاول مرة أخرى.")
  }
}

export async function getPromoterLeaveRequestsFor(
  identity: PromoterIdentity,
  limit = 200,
): Promise<PromoterLeaveRequest[]> {
  const promoterName = cleanName(identity.name)
  const promoterPhone = normalizePhone(identity.phone)
  if (!isValidPhoneDigits(promoterPhone)) return []
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 200, 1), 500)

  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_LEAVE_TYPE)
    .like("message", `%${LEAVE_PREFIX}%"p":"${promoterPhone}"%`)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (error) {
    console.error("[v0] Error loading promoter requests:", error)
    throw new Error("تعذر تحميل قرارات الطلبات. حاول مرة أخرى.")
  }

  const key = getIdentityKey({ name: promoterName, phone: promoterPhone })
  const requests = (data || [])
    .map((row) => parseLeaveRow(row))
    .filter((request): request is PromoterLeaveRequest => request !== null)
    .filter((request) => getIdentityKey({ name: request.promoterName, phone: request.promoterPhone }) === key)
  const notifications = await getPromoterDecisionNotifications(5000, promoterPhone)
  return attachPromoterDecisionNotifications(requests, notifications)
}

export async function acknowledgePromoterDecisionNotification(
  requestId: string,
  identity: PromoterIdentity,
): Promise<void> {
  if (typeof requestId !== "string" || !requestId || requestId.length > MAX_RECORD_ID_LENGTH) {
    throw new Error("معرّف الإشعار غير صالح.")
  }
  const phone = normalizePhone(identity.phone)
  if (!isValidPhoneDigits(phone)) throw new Error("هوية المندوب غير صالحة.")

  const id = getPromoterDecisionNotificationId(requestId)
  const { data: existing, error: readError } = await supabase
    .from("notifications")
    .select("id, message, is_read, created_at")
    .eq("id", id)
    .eq("type", PROMOTER_DECISION_NOTIFICATION_TYPE)
    .maybeSingle()

  if (readError) {
    console.error("[v0] Error reading promoter decision notification:", readError)
    throw new Error("تعذر تأكيد قراءة الإشعار. حاول مرة أخرى.")
  }
  const notification = existing ? parsePromoterDecisionNotification(existing) : null
  if (!notification || normalizePhone(notification.promoterPhone) !== phone) {
    throw new Error("لم يتم العثور على الإشعار.")
  }
  if (notification.notificationRead) return

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("type", PROMOTER_DECISION_NOTIFICATION_TYPE)
  if (error) {
    console.error("[v0] Error acknowledging promoter decision notification:", error)
    throw new Error("تعذر تأكيد قراءة الإشعار. حاول مرة أخرى.")
  }
}

export async function acknowledgePromoterLeaveRequest(id: string): Promise<void> {
  if (typeof id !== "string" || !id || id.length > MAX_RECORD_ID_LENGTH) {
    throw new Error("معرّف الطلب غير صالح.")
  }

  const { data: existing, error: readError } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("id", id)
    .eq("type", PROMOTER_LEAVE_TYPE)
    .maybeSingle()

  if (readError) {
    console.error("[v0] Error reading promoter request:", readError)
    throw new Error("تعذر تأكيد قراءة القرار. حاول مرة أخرى.")
  }

  const current = existing ? parseLeaveRow(existing) : null
  if (!current) {
    throw new Error("لم يتم العثور على الطلب.")
  }
  if (current.acknowledged || current.status === "pending") return

  const payload: LeavePayload = {
    n: current.promoterName,
    p: current.promoterPhone,
    d: current.days,
    r: current.reason,
    at: current.requestedAt,
    k: current.kind,
    st: current.status,
    rv: current.reviewedAt ?? undefined,
    ak: true,
  }

  const { error } = await supabase
    .from("notifications")
    .update({ message: `${LEAVE_PREFIX}${JSON.stringify(payload)}` })
    .eq("id", id)
    .eq("type", PROMOTER_LEAVE_TYPE)

  if (error) {
    console.error("[v0] Error acknowledging promoter request:", error)
    throw new Error("تعذر تأكيد قراءة القرار. حاول مرة أخرى.")
  }
}

export function isRequestCreditInPeriod(
  request: PromoterLeaveRequest,
  period: PromoterPeriod,
  now = new Date(),
): boolean {
  if (request.status !== "approved" || !request.reviewedAt) return false
  return isVisitInPeriod(request.reviewedAt, period, now)
}

/**
 * Visit credits earned from approved requests inside the measured period.
 * Only an approval counts (5 visits per approved day); pending or rejected requests add nothing.
 */
export function countApprovedRequestVisits(
  requests: PromoterLeaveRequest[],
  promoterKey: string,
  period: PromoterPeriod,
  now = new Date(),
): number {
  return requests.reduce((sum, request) => {
    if (getIdentityKey({ name: request.promoterName, phone: request.promoterPhone }) !== promoterKey) return sum
    if (!isRequestCreditInPeriod(request, period, now)) return sum
    return sum + request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT
  }, 0)
}

/**
 * Starts a silent activity trail for one page session. It logs the page-open time,
 * the page-open coordinates, the visit submit time and coordinates, and the last
 * activity time. Tracking never blocks or surfaces errors to the promoter flow.
 */
export async function startPromoterActivity(input: {
  promoter: PromoterIdentity
  openedAt: string
}): Promise<PromoterActivityHandle | null> {
  const promoterName = cleanName(input.promoter.name)
  const promoterPhone = normalizePhone(input.promoter.phone)
  const openedAt = toIsoDate(input.openedAt) || new Date().toISOString()
  if (promoterName.length < 2 || !isValidPhoneDigits(promoterPhone)) return null

  const payload: ActivityPayload = {
    o: openedAt,
    n: promoterName,
    p: promoterPhone,
    la: openedAt,
  }

  try {
    const { data, error } = await supabase
      .from("notifications")
      .insert({
        type: PROMOTER_ACTIVITY_TYPE,
        message: encodeActivityPayload(payload),
        is_read: true,
        user_id: null,
      })
      .select("id")
      .single()

    if (error || !data) {
      console.error("[v0] Error creating promoter activity log:", error)
      return null
    }

    const id = data.id as string
    let queue: Promise<void> = Promise.resolve()

    const persist = (): Promise<void> => {
      // Serialize updates so rapid activity changes can never land out of order.
      queue = queue
        .then(async () => {
          const { error: updateError } = await supabase
            .from("notifications")
            .update({ message: encodeActivityPayload(payload) })
            .eq("id", id)
            .eq("type", PROMOTER_ACTIVITY_TYPE)

          if (updateError) {
            console.error("[v0] Error updating promoter activity log:", updateError)
          }
        })
        .catch((updateError) => {
          console.error("[v0] Error updating promoter activity log:", updateError)
        })
      return queue
    }

    return {
      id,
      setOpenPosition(position) {
        const normalized = toActivityPosition(position)
        if (!normalized) return Promise.resolve()
        payload.op = normalized
        return persist()
      },
      markSubmitted({ submittedAt, position }) {
        const normalized = toActivityPosition(position)
        const submittedIso = toIsoDate(submittedAt) || new Date().toISOString()
        payload.s = normalized ? { at: submittedIso, ...normalized } : { at: submittedIso }
        payload.la = submittedIso
        return persist()
      },
      touch(at) {
        payload.la = toIsoDate(at) || new Date().toISOString()
        return persist()
      },
      flush(at) {
        payload.la = toIsoDate(at) || new Date().toISOString()
        try {
          // The page may be unloaded right away, so send a keepalive REST update instead of the queued client call.
          void fetch(
            `${supabaseUrl}/rest/v1/notifications?id=eq.${encodeURIComponent(id)}&type=eq.${PROMOTER_ACTIVITY_TYPE}`,
            {
              method: "PATCH",
              keepalive: true,
              headers: {
                "Content-Type": "application/json",
                apikey: supabaseAnonKey,
                Authorization: `Bearer ${supabaseAnonKey}`,
                Prefer: "return=minimal",
              },
              body: JSON.stringify({ message: encodeActivityPayload(payload) }),
            },
          )
        } catch {
          // Closing the page: best-effort update only.
        }
      },
    }
  } catch (error) {
    console.error("[v0] Error creating promoter activity log:", error)
    return null
  }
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

  const payload = toVisitPayload({ ...visit, note: clean })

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

  if (/^[a-zA-Z0-9-]+$/.test(visitId)) {
    const { error: statError } = await supabase
      .from("notifications")
      .update({ message: encodePayload({ ...payload, v: visitId } satisfies VisitPayload) })
      .eq("type", PROMOTER_VISIT_STAT_TYPE)
      .ilike("message", `%"v":"${visitId}"%`)

    if (statError) {
      console.error("[v0] Error syncing promoter visit stat note:", statError)
    }
  }

  return updated
}

/**
 * Permanently deletes the selected visit report rows from the database.
 * Every visit is written to the append-only statistics log before its report row is
 * removed, so each promoter's counted visits never go down after a deletion.
 */
export async function deletePromoterVisitReports(visitIds: string[]): Promise<number> {
  const ids = Array.from(
    new Set(visitIds.filter((id) => typeof id === "string" && id.trim().length > 0 && id.length <= 100)),
  )
  if (ids.length === 0) return 0

  const { data: rows, error: readError } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_VISIT_TYPE)
    .in("id", ids)

  if (readError) {
    console.error("[v0] Error loading promoter visit reports:", readError)
    throw new Error("تعذر حذف التقرير. حاول مرة أخرى.")
  }

  const reportRows = rows || []
  const targets = reportRows
    .map((row) => parseVisitRow(row))
    .filter((visit): visit is PromoterVisit => visit !== null)

  if (targets.length === 0) return 0

  // Lock in the counted visit before the report row disappears.
  const stats = await ensurePromoterVisitStats(targets)
  const countedIds = new Set(stats.map((visit) => visit.id))
  const missingCounts = targets.filter((visit) => !countedIds.has(visit.id))
  if (missingCounts.length > 0) {
    console.error(
      "[v0] Aborting promoter report delete because visit stats could not be recorded:",
      missingCounts.map((visit) => visit.id),
    )
    throw new Error("تعذر تثبيت عدد الزيارات قبل الحذف. حاول مرة أخرى.")
  }

  const rowIds = reportRows.map((row) => row.id)
  const { data: deletedRows, error: deleteError } = await supabase
    .from("notifications")
    .delete()
    .eq("type", PROMOTER_VISIT_TYPE)
    .in("id", rowIds)
    .select("id")

  if (deleteError) {
    console.error("[v0] Error deleting promoter visit reports:", deleteError)
    throw new Error("تعذر حذف التقرير. حاول مرة أخرى.")
  }

  const deleted = deletedRows?.length ?? 0
  if (deleted === 0) {
    throw new Error("تعذر حذف التقرير من قاعدة البيانات. حاول مرة أخرى.")
  }
  if (deleted < rowIds.length) {
    throw new Error(`تم حذف ${deleted} تقرير وتعذر حذف ${rowIds.length - deleted}. حاول مرة أخرى.`)
  }

  return deleted
}

export function formatVisitAlertKey(visitId: string, kind: string): string {
  return `${visitId}:${kind}`
}

function isValidRecordId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= MAX_RECORD_ID_LENGTH
}

function isValidAlertKey(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_ALERT_KEY_LENGTH && ALERT_KEY_PATTERN.test(value)
}

function describeDatabaseFailure(
  error: { code?: string | null; message?: string | null; details?: string | null } | null | undefined,
  fallback: string,
  rlsMessage: string,
): string {
  const code = error?.code ?? ""
  const text = `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase()
  if (
    code === "42501" ||
    code === "PGRST301" ||
    text.includes("row-level security") ||
    text.includes("permission denied") ||
    text.includes("insufficient privilege")
  ) {
    return rlsMessage
  }
  return fallback
}

function parseDismissalRow(row: { message: string | null }): string[] {
  if (!row.message?.startsWith(DISMISSAL_PREFIX)) return []

  try {
    const payload = JSON.parse(row.message.slice(DISMISSAL_PREFIX.length)) as Partial<DismissalPayload>
    if (!Array.isArray(payload.k)) return []
    return payload.k.filter(isValidAlertKey)
  } catch {
    return []
  }
}

export async function getPromoterAlertDismissals(limit = 5000): Promise<Set<string>> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 5000, 1), 5000)
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message")
    .eq("type", PROMOTER_ALERT_DISMISSAL_TYPE)
    .order("created_at", { ascending: false })
    .limit(safeLimit)

  if (error) {
    console.error("[v0] Error loading dismissed promoter alerts:", error)
    throw new Error(
      describeDatabaseFailure(
        error,
        "تعذر تحميل التنبيهات المحذوفة. حاول مرة أخرى.",
        "تعذر تحميل التنبيهات المحذوفة: صلاحيات القراءة (RLS) على جدول notifications تمنع الوصول.",
      ),
    )
  }

  const keys = new Set<string>()
  for (const row of data || []) {
    for (const key of parseDismissalRow(row)) keys.add(key)
  }
  return keys
}

async function deletePromoterActivityRows(
  activityIds: string[],
): Promise<{ deletedIds: string[]; failedIds: string[] }> {
  const ids = Array.from(new Set(activityIds.filter(isValidRecordId)))
  if (ids.length === 0) return { deletedIds: [], failedIds: [] }

  const CHUNK_SIZE = 100
  const deletedIds: string[] = []
  const unresolvedIds: string[] = []

  for (let index = 0; index < ids.length; index += CHUNK_SIZE) {
    const chunk = ids.slice(index, index + CHUNK_SIZE)
    const { data, error } = await supabase
      .from("notifications")
      .delete()
      .eq("type", PROMOTER_ACTIVITY_TYPE)
      .in("id", chunk)
      .select("id")

    if (error) {
      console.error("[v0] Error deleting promoter activity logs:", error)
      throw new Error(
        describeDatabaseFailure(
          error,
          "تعذر حذف سجل النشاط من قاعدة البيانات. حاول مرة أخرى.",
          "تعذر حذف سجل النشاط: صلاحيات قاعدة البيانات (RLS) على جدول notifications تمنع الحذف. فعّل سياسة الحذف ثم أعد المحاولة.",
        ),
      )
    }

    const deletedNow = new Set((data || []).map((row) => row.id as string))
    for (const id of chunk) {
      if (deletedNow.has(id)) deletedIds.push(id)
      else unresolvedIds.push(id)
    }
  }

  // A delete silently filtered by RLS returns no rows and no error, so verify what remains.
  const stillPresent = new Set<string>()
  for (let index = 0; index < unresolvedIds.length; index += CHUNK_SIZE) {
    const chunk = unresolvedIds.slice(index, index + CHUNK_SIZE)
    const { data, error } = await supabase
      .from("notifications")
      .select("id")
      .eq("type", PROMOTER_ACTIVITY_TYPE)
      .in("id", chunk)

    if (error) {
      console.error("[v0] Error verifying promoter activity deletion:", error)
      for (const id of chunk) stillPresent.add(id)
      continue
    }

    for (const row of data || []) stillPresent.add(row.id as string)
  }

  const failedIds = unresolvedIds.filter((id) => stillPresent.has(id))
  // Rows that no longer exist were already deleted earlier, so the alert can still be cleared.
  const alreadyGoneIds = unresolvedIds.filter((id) => !stillPresent.has(id))
  return { deletedIds: [...deletedIds, ...alreadyGoneIds], failedIds }
}

async function persistPromoterAlertDismissals(keys: string[]): Promise<void> {
  const unique = Array.from(new Set(keys.filter(isValidAlertKey)))
  if (unique.length === 0) return

  const CHUNK_SIZE = 200
  const dismissedAt = new Date().toISOString()
  const rows = []
  for (let index = 0; index < unique.length; index += CHUNK_SIZE) {
    const chunk = unique.slice(index, index + CHUNK_SIZE)
    const payload: DismissalPayload = { k: chunk, at: dismissedAt }
    rows.push({
      type: PROMOTER_ALERT_DISMISSAL_TYPE,
      message: `${DISMISSAL_PREFIX}${JSON.stringify(payload)}`,
      is_read: true,
      user_id: null,
    })
  }

  const { data, error } = await supabase.from("notifications").insert(rows).select("id")

  if (error) {
    console.error("[v0] Error storing dismissed promoter alerts:", error)
    throw new Error(
      describeDatabaseFailure(
        error,
        "تعذر حفظ التنبيهات المحذوفة في قاعدة البيانات. حاول مرة أخرى.",
        "تعذر حفظ التنبيهات المحذوفة: صلاحيات قاعدة البيانات (RLS) على جدول notifications تمنع الإضافة. فعّل سياسة الإضافة ثم أعد المحاولة.",
      ),
    )
  }

  if (!data || data.length < rows.length) {
    throw new Error("تعذر حفظ التنبيهات المحذوفة في قاعدة البيانات. حاول مرة أخرى.")
  }
}

function normalizeDismissalTargets(
  targets: PromoterAlertDismissalTarget[],
): PromoterAlertDismissalTarget[] {
  const byVisit = new Map<string, { alertKinds: Set<string>; activityId: string | null }>()

  for (const target of targets) {
    if (!target || !isValidRecordId(target.visitId)) continue
    const visitId = target.visitId.trim()
    const entry = byVisit.get(visitId) ?? { alertKinds: new Set<string>(), activityId: null }

    for (const kind of target.alertKinds || []) {
      if (isValidAlertKey(formatVisitAlertKey(visitId, kind))) entry.alertKinds.add(kind)
    }
    if (!entry.activityId && isValidRecordId(target.activityId)) {
      entry.activityId = target.activityId.trim()
    }
    byVisit.set(visitId, entry)
  }

  return Array.from(byVisit.entries()).map(([visitId, entry]) => ({
    visitId,
    alertKinds: Array.from(entry.alertKinds),
    activityId: entry.activityId,
  }))
}

/**
 * Permanently deletes the promoter_activity rows behind the selected alerts and records the
 * hidden alert keys so duplicate alerts computed from saved visits stay dismissed after reload.
 * Visit reports and promoter_visit_stat rows are never touched, so counted visits never drop.
 */
export async function dismissPromoterAlerts(
  targets: PromoterAlertDismissalTarget[],
): Promise<PromoterAlertDismissalResult> {
  const normalized = normalizeDismissalTargets(targets)
  if (normalized.length === 0) return { ...EMPTY_PROMOTER_ALERT_DISMISSAL_RESULT }

  const activityIds = normalized
    .map((target) => target.activityId)
    .filter((id): id is string => isValidRecordId(id))
  const { deletedIds, failedIds } = await deletePromoterActivityRows(activityIds)
  const failedActivitySet = new Set(failedIds)

  const dismissedVisitIds: string[] = []
  const failedVisitIds: string[] = []
  const dismissedKeys: string[] = []

  for (const target of normalized) {
    if (target.activityId && failedActivitySet.has(target.activityId)) {
      failedVisitIds.push(target.visitId)
      continue
    }
    dismissedVisitIds.push(target.visitId)
    for (const kind of target.alertKinds) {
      dismissedKeys.push(formatVisitAlertKey(target.visitId, kind))
    }
  }

  if (dismissedVisitIds.length === 0) {
    throw new Error(
      "تعذر حذف سجل النشاط من قاعدة البيانات. تحقق من صلاحيات الحذف (RLS) على جدول notifications ثم أعد المحاولة.",
    )
  }

  await persistPromoterAlertDismissals(dismissedKeys)

  return {
    dismissedKeys,
    dismissedVisitIds,
    deletedActivityIds: deletedIds,
    failedActivityIds: failedIds,
    failedVisitIds,
  }
}

export function getPromoterKey(visit: Pick<PromoterVisit, "promoterName" | "promoterPhone">): string {
  return getIdentityKey({ name: visit.promoterName, phone: visit.promoterPhone })
}

export async function getPromoterProfiles(): Promise<PromoterProfile[]> {
  const rows = await fetchProfileRows()
  const byKey = new Map<string, PromoterProfile>()

  for (const row of rows) {
    const profile = parseProfileRow(row)
    if (!profile) continue
    const current = byKey.get(profile.key)
    if (!current || new Date(profile.updatedAt).getTime() >= new Date(current.updatedAt).getTime()) {
      byKey.set(profile.key, profile)
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, "ar"))
}

export async function getPromoterSettings(): Promise<PromoterSettings> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, message, created_at")
    .eq("type", PROMOTER_SETTINGS_TYPE)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[v0] Error loading promoter settings:", error)
    throw new Error("تعذر تحميل إعدادات مندوبي الدعاية. حاول مرة أخرى.")
  }

  for (const row of data || []) {
    const settings = parseSettingsRow(row)
    if (settings) return settings
  }

  return { paused: false }
}

export async function setPromoterPaused(paused: boolean): Promise<PromoterSettings> {
  const next: PromoterSettings = { paused: paused === true }
  const payload: SettingsPayload = { paused: next.paused, u: new Date().toISOString() }
  const message = `${SETTINGS_PREFIX}${JSON.stringify(payload)}`

  const { data: existingRows, error: readError } = await supabase
    .from("notifications")
    .select("id")
    .eq("type", PROMOTER_SETTINGS_TYPE)

  if (readError) {
    console.error("[v0] Error reading promoter settings:", readError)
    throw new Error("تعذر حفظ إعدادات مندوبي الدعاية. حاول مرة أخرى.")
  }

  if (existingRows && existingRows.length > 0) {
    const { error } = await supabase
      .from("notifications")
      .update({ message })
      .eq("type", PROMOTER_SETTINGS_TYPE)

    if (error) {
      console.error("[v0] Error updating promoter settings:", error)
      throw new Error("تعذر حفظ إعدادات مندوبي الدعاية. حاول مرة أخرى.")
    }

    return next
  }

  const { error } = await supabase.from("notifications").insert({
    type: PROMOTER_SETTINGS_TYPE,
    message,
    is_read: true,
    user_id: null,
  })

  if (error) {
    console.error("[v0] Error creating promoter settings:", error)
    throw new Error("تعذر حفظ إعدادات مندوبي الدعاية. حاول مرة أخرى.")
  }

  return next
}

async function savePromoterProfile(input: {
  name: string
  phone: string
  suspended?: boolean
  accessCodeHash?: string | null
}): Promise<PromoterProfile> {
  const name = cleanName(input.name)
  const phone = normalizePhone(input.phone)
  if (name.length < 2) throw new Error("اسم المندوب غير صالح.")
  if (!isValidPhoneDigits(phone)) throw new Error("رقم الهاتف غير صالح.")

  const key = getIdentityKey({ name, phone })
  const rows = await fetchProfileRows()
  const matchingRows = rows.filter((row) => parseProfileRow(row)?.key === key)
  const existing = matchingRows
    .map((row) => parseProfileRow(row))
    .filter((profile): profile is PromoterProfile => profile !== null)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0]

  const now = new Date().toISOString()
  const next = {
    key,
    name,
    phone,
    suspended: input.suspended ?? existing?.suspended ?? false,
    accessCodeHash: input.accessCodeHash === undefined ? (existing?.accessCodeHash ?? null) : input.accessCodeHash,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  const message = encodeProfileMessage(next)

  if (matchingRows.length > 0) {
    const { error } = await supabase
      .from("notifications")
      .update({ message })
      .in("id", matchingRows.map((row) => row.id))

    if (error) {
      console.error("[v0] Error updating promoter profile:", error)
      throw new Error("تعذر حفظ بيانات المندوب. حاول مرة أخرى.")
    }

    return {
      id: matchingRows[0].id,
      key: next.key,
      name: next.name,
      phone: next.phone,
      suspended: next.suspended,
      hasAccessCode: next.accessCodeHash !== null,
      accessCodeHash: next.accessCodeHash,
      createdAt: next.createdAt,
      updatedAt: next.updatedAt,
    }
  }

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      type: PROMOTER_PROFILE_TYPE,
      message,
      is_read: true,
      user_id: null,
    })
    .select("id, message, created_at")
    .single()

  if (error || !data) {
    console.error("[v0] Error creating promoter profile:", error)
    throw new Error("تعذر حفظ بيانات المندوب. حاول مرة أخرى.")
  }

  const created = parseProfileRow(data)
  if (!created) throw new Error("تعذر حفظ بيانات المندوب. حاول مرة أخرى.")
  return created
}

export async function upsertPromoterProfile(input: { name: string; phone: string }): Promise<PromoterProfile> {
  return savePromoterProfile({ name: input.name, phone: input.phone })
}

export async function setPromoterAccessCode(
  promoter: { name: string; phone: string },
  code: string,
): Promise<PromoterProfile> {
  const clean = normalizePhone(code)
  if (clean.length < 4 || clean.length > 10) {
    throw new Error("رمز الدخول يجب أن يتكون من 4 إلى 10 أرقام.")
  }
  const accessCodeHash = await hashPassword(clean)
  return savePromoterProfile({ name: promoter.name, phone: promoter.phone, accessCodeHash })
}

export async function setPromoterSuspended(
  promoter: { name: string; phone: string },
  suspended: boolean,
): Promise<PromoterProfile> {
  return savePromoterProfile({ name: promoter.name, phone: promoter.phone, suspended: suspended === true })
}

export async function verifyPromoterAccessCode(
  identity: { name: string; phone: string },
  code: string,
): Promise<boolean> {
  const key = getIdentityKey(identity)
  const profiles = await getPromoterProfiles()
  const profile = profiles.find((item) => item.key === key)
  if (!profile?.accessCodeHash) return false
  return verifyPassword(normalizePhone(code), profile.accessCodeHash)
}

export async function getPromoterAccessState(identity: { name: string; phone: string }): Promise<PromoterAccessState> {
  const key = getIdentityKey(identity)
  const [settings, profiles] = await Promise.all([getPromoterSettings(), getPromoterProfiles()])
  const profile = profiles.find((item) => item.key === key)

  if (profile) {
    return {
      exists: true,
      suspended: profile.suspended,
      hasAccessCode: profile.hasAccessCode,
      paused: settings.paused,
    }
  }

  const visits = await getPromoterVisits(5000)
  const exists = visits.some((visit) => getPromoterKey(visit) === key)

  return { exists, suspended: false, hasAccessCode: false, paused: settings.paused }
}

export async function deletePromoter(promoterKey: string): Promise<void> {
  const PAGE_SIZE = 1000
  const visitIds: string[] = []

  for (const type of [PROMOTER_VISIT_TYPE, PROMOTER_VISIT_STAT_TYPE]) {
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, message, created_at")
        .eq("type", type)
        .order("created_at", { ascending: true })
        .range(from, from + PAGE_SIZE - 1)

      if (error) {
        console.error("[v0] Error loading promoter visits for deletion:", error)
        throw new Error("تعذر حذف المندوب. حاول مرة أخرى.")
      }

      const rows = data || []
      for (const row of rows) {
        const visit = parseVisitRow(row)
        if (visit && getPromoterKey(visit) === promoterKey) visitIds.push(row.id)
      }
      if (rows.length < PAGE_SIZE) break
    }
  }

  const activityIds: string[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("notifications")
      .select("id, message")
      .eq("type", PROMOTER_ACTIVITY_TYPE)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      console.error("[v0] Error loading promoter activity logs for deletion:", error)
      throw new Error("تعذر حذف المندوب. حاول مرة أخرى.")
    }

    const rows = data || []
    for (const row of rows) {
      if (parseActivityPromoterKey(row) === promoterKey) activityIds.push(row.id)
    }
    if (rows.length < PAGE_SIZE) break
  }

  const rowIds = [...visitIds, ...activityIds]

  for (let index = 0; index < rowIds.length; index += PAGE_SIZE) {
    const chunk = rowIds.slice(index, index + PAGE_SIZE)
    const { error } = await supabase.from("notifications").delete().in("id", chunk)
    if (error) {
      console.error("[v0] Error deleting promoter visits:", error)
      throw new Error("تعذر حذف زيارات المندوب. حاول مرة أخرى.")
    }
  }

  const profileRows = await fetchProfileRows()
  const profileIds = profileRows
    .filter((row) => parseProfileRow(row)?.key === promoterKey)
    .map((row) => row.id)

  if (profileIds.length > 0) {
    const { error } = await supabase.from("notifications").delete().in("id", profileIds)
    if (error) {
      console.error("[v0] Error deleting promoter profile:", error)
      throw new Error("تعذر حذف المندوب. حاول مرة أخرى.")
    }
  }
}

export async function findPromoter(identifier: string): Promise<PromoterIdentity | null> {
  const trimmed = identifier.trim()
  if (!trimmed) return null

  const digits = normalizePhone(trimmed)
  const isPhoneInput = digits.length >= 7 && /^[\d\s+\-()٠-٩۰-۹]+$/.test(trimmed)
  const wantedName = normalizeName(trimmed)

  const profiles = await getPromoterProfiles()
  const profile = isPhoneInput
    ? profiles.find((item) => item.phone && normalizePhone(item.phone) === digits)
    : profiles.find((item) => normalizeName(item.name) === wantedName)
  if (profile) {
    return { name: profile.name, phone: profile.phone }
  }

  const visits = await getPromoterVisits(5000)
  if (visits.length === 0) return null

  if (isPhoneInput) {
    const byPhone = visits.find((visit) => visit.promoterPhone && normalizePhone(visit.promoterPhone) === digits)
    if (byPhone) {
      return { name: byPhone.promoterName, phone: byPhone.promoterPhone }
    }
  }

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

function getCenterStorageKey(identity: PromoterIdentity): string {
  return `foramen_promoter_center:${getIdentityKey(identity)}`
}

export function loadLastPromoterCenter(identity: PromoterIdentity): string {
  try {
    const value = window.localStorage.getItem(getCenterStorageKey(identity))
    return cleanCenterName(value)
  } catch {
    return ""
  }
}

export function saveLastPromoterCenter(identity: PromoterIdentity, centerName: string): void {
  const clean = cleanCenterName(centerName)
  if (clean.length < 2) return
  try {
    window.localStorage.setItem(getCenterStorageKey(identity), clean)
  } catch {
    // Remembering the center is a convenience only.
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
    "🧑‍⚕️ زيارة دعاية",
    `الطبيب: ${visit.promoterName}`,
    `المركز: ${visit.centerName || "غير محدد"}`,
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
