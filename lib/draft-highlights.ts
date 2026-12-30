import { ORDER_IMAGES_BUCKET } from "@/lib/order-image-upload"
import { supabase } from "@/lib/supabase-client"

export type DraftHighlightKind = "coming_soon" | "new_arrival" | "offer"

export type DraftHighlightSlotId = "slot-1" | "slot-2" | "slot-3" | "slot-4" | "slot-5"

export interface DraftHighlightCard {
  id: DraftHighlightSlotId
  kind: DraftHighlightKind
  imageUrl: string
  description: string
  /** Only active cards are shown on the Draft page; inactive ones stay in the admin dialog */
  active: boolean
}

export interface DraftHighlightSlotDefinition {
  id: DraftHighlightSlotId
  /** null when the manager picks the card type from the dropdown */
  fixedKind: DraftHighlightKind | null
  defaultKind: DraftHighlightKind
}

export interface DraftDoctor {
  id: string
  name: string
  specialty: string
  phone: string
  bio: string
  imageUrl: string
}

export interface DraftCompanyInfo {
  name: string
  description: string
  imageUrl: string
}

export interface DraftPageInfo {
  doctors: DraftDoctor[]
  company: DraftCompanyInfo
  facebookUrl: string
}

export type DraftPortalNoticeKind = "important" | "info"

export interface DraftPortalNotice {
  id: string
  kind: DraftPortalNoticeKind
  title: string
  body: string
  /** Only active notices are shown on the dental centers portal */
  active: boolean
}

export interface DraftPortalSettings {
  /** Show the compact Foramen products card in the portal hero. */
  showProductsCard: boolean
  /** Show the reserved flexible zone, which has no content yet. */
  showFutureZone: boolean
}

export interface DraftPageContent {
  cards: DraftHighlightCard[]
  info: DraftPageInfo
  notices: DraftPortalNotice[]
  portal: DraftPortalSettings
}

export const DRAFT_HIGHLIGHTS_SWR_KEY = "draft-highlights"

export const DRAFT_HIGHLIGHT_KINDS: readonly DraftHighlightKind[] = ["coming_soon", "new_arrival", "offer"]

export const DRAFT_HIGHLIGHT_SLOTS: readonly DraftHighlightSlotDefinition[] = [
  { id: "slot-1", fixedKind: "coming_soon", defaultKind: "coming_soon" },
  { id: "slot-2", fixedKind: "new_arrival", defaultKind: "new_arrival" },
  { id: "slot-3", fixedKind: "offer", defaultKind: "offer" },
  { id: "slot-4", fixedKind: null, defaultKind: "coming_soon" },
  { id: "slot-5", fixedKind: null, defaultKind: "new_arrival" },
]

export const DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH = 600
export const DRAFT_DOCTOR_LIMIT = 12
export const DRAFT_DOCTOR_NAME_MAX_LENGTH = 80
export const DRAFT_DOCTOR_SPECIALTY_MAX_LENGTH = 80
export const DRAFT_DOCTOR_PHONE_MAX_LENGTH = 24
export const DRAFT_DOCTOR_BIO_MAX_LENGTH = 1200
export const DRAFT_COMPANY_NAME_MAX_LENGTH = 120
export const DRAFT_COMPANY_DESCRIPTION_MAX_LENGTH = 1600
export const DRAFT_FACEBOOK_URL_MAX_LENGTH = 300
export const DRAFT_PORTAL_NOTICE_LIMIT = 6
export const DRAFT_PORTAL_NOTICE_TITLE_MAX_LENGTH = 120
export const DRAFT_PORTAL_NOTICE_BODY_MAX_LENGTH = 600
export const DRAFT_PORTAL_NOTICE_KINDS: readonly DraftPortalNoticeKind[] = ["important", "info"]

// The cards config lives as a JSON object in the shared public bucket, so the
// feature works with the storage policies the app already has (no DB migration).
export const DRAFT_HIGHLIGHT_CONFIG_PATH = "draft-highlights/config.json"
export const DRAFT_HIGHLIGHT_IMAGE_FOLDER = "draft-highlights/cards"
export const DRAFT_DOCTOR_IMAGE_FOLDER = "draft-highlights/doctors"
export const DRAFT_COMPANY_IMAGE_FOLDER = "draft-highlights/company"

function isDraftHighlightKind(value: unknown): value is DraftHighlightKind {
  return typeof value === "string" && (DRAFT_HIGHLIGHT_KINDS as readonly string[]).includes(value)
}

function normalizeImageUrl(value: unknown): string {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  return trimmed.startsWith("https://") ? trimmed : ""
}

function normalizeText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return ""
  return value.trim().slice(0, maxLength)
}

export function normalizeFacebookUrl(value: unknown): string {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== "https:" && url.protocol !== "http:") return ""
    const host = url.hostname.toLowerCase().replace(/^www\./, "")
    const isFacebookHost =
      host === "facebook.com" ||
      host.endsWith(".facebook.com") ||
      host === "fb.com" ||
      host.endsWith(".fb.com") ||
      host === "fb.me" ||
      host === "m.me"
    if (!isFacebookHost) return ""
    url.protocol = "https:"
    return url.toString().slice(0, DRAFT_FACEBOOK_URL_MAX_LENGTH)
  } catch {
    return ""
  }
}

export function createDefaultDraftHighlights(): DraftHighlightCard[] {
  return DRAFT_HIGHLIGHT_SLOTS.map((slot) => ({
    id: slot.id,
    kind: slot.defaultKind,
    imageUrl: "",
    description: "",
    active: true,
  }))
}

export function normalizeDraftHighlights(input: unknown): DraftHighlightCard[] {
  const source = Array.isArray(input) ? input : []
  return DRAFT_HIGHLIGHT_SLOTS.map((slot) => {
    const raw = source.find(
      (item): item is Partial<Record<keyof DraftHighlightCard, unknown>> =>
        Boolean(item) && typeof item === "object" && (item as { id?: unknown }).id === slot.id,
    )
    const kind = slot.fixedKind ?? (isDraftHighlightKind(raw?.kind) ? raw.kind : slot.defaultKind)
    const description = typeof raw?.description === "string" ? raw.description.trim() : ""
    return {
      id: slot.id,
      kind,
      imageUrl: normalizeImageUrl(raw?.imageUrl),
      description: description.slice(0, DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH),
      // Each card is toggled independently. Configs saved before activation
      // existed have no `active` field: keep those cards visible.
      active: raw?.active === false ? false : true,
    }
  })
}

function normalizeDoctor(input: unknown, index: number): DraftDoctor | null {
  if (!input || typeof input !== "object") return null
  const raw = input as Partial<Record<keyof DraftDoctor, unknown>>
  const doctor: DraftDoctor = {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 80) : `doctor-${index + 1}`,
    name: normalizeText(raw.name, DRAFT_DOCTOR_NAME_MAX_LENGTH),
    specialty: normalizeText(raw.specialty, DRAFT_DOCTOR_SPECIALTY_MAX_LENGTH),
    phone: normalizeText(raw.phone, DRAFT_DOCTOR_PHONE_MAX_LENGTH),
    bio: normalizeText(raw.bio, DRAFT_DOCTOR_BIO_MAX_LENGTH),
    imageUrl: normalizeImageUrl(raw.imageUrl),
  }
  if (!doctor.name && !doctor.specialty && !doctor.phone && !doctor.bio && !doctor.imageUrl) return null
  return doctor
}

function normalizeCompanyInfo(input: unknown): DraftCompanyInfo {
  const raw = input && typeof input === "object" ? (input as Partial<Record<keyof DraftCompanyInfo, unknown>>) : {}
  return {
    name: normalizeText(raw.name, DRAFT_COMPANY_NAME_MAX_LENGTH),
    description: normalizeText(raw.description, DRAFT_COMPANY_DESCRIPTION_MAX_LENGTH),
    imageUrl: normalizeImageUrl(raw.imageUrl),
  }
}

export function createDefaultDraftPageInfo(): DraftPageInfo {
  return {
    doctors: [],
    company: { name: "", description: "", imageUrl: "" },
    facebookUrl: "",
  }
}

export function normalizeDraftPageInfo(input: unknown): DraftPageInfo {
  const raw = input && typeof input === "object" ? (input as Partial<Record<keyof DraftPageInfo, unknown>>) : {}
  const doctorsSource = Array.isArray(raw.doctors) ? raw.doctors : []
  const doctors = doctorsSource
    .slice(0, DRAFT_DOCTOR_LIMIT)
    .map((item, index) => normalizeDoctor(item, index))
    .filter((doctor): doctor is DraftDoctor => doctor !== null)
  return {
    doctors,
    company: normalizeCompanyInfo(raw.company),
    facebookUrl: normalizeFacebookUrl(raw.facebookUrl),
  }
}

function normalizePortalNotice(input: unknown, index: number): DraftPortalNotice | null {
  if (!input || typeof input !== "object") return null
  const raw = input as Partial<Record<keyof DraftPortalNotice, unknown>>
  const notice: DraftPortalNotice = {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 80) : `notice-${index + 1}`,
    kind: raw.kind === "info" ? "info" : "important",
    title: normalizeText(raw.title, DRAFT_PORTAL_NOTICE_TITLE_MAX_LENGTH),
    body: normalizeText(raw.body, DRAFT_PORTAL_NOTICE_BODY_MAX_LENGTH),
    active: raw.active === false ? false : true,
  }
  if (!notice.title && !notice.body) return null
  return notice
}

export function normalizePortalNotices(input: unknown): DraftPortalNotice[] {
  const source = Array.isArray(input) ? input : []
  return source
    .slice(0, DRAFT_PORTAL_NOTICE_LIMIT)
    .map((item, index) => normalizePortalNotice(item, index))
    .filter((notice): notice is DraftPortalNotice => notice !== null)
}

export function createDefaultPortalNotices(): DraftPortalNotice[] {
  return []
}

export function getActivePortalNotices(notices: DraftPortalNotice[]): DraftPortalNotice[] {
  return notices.filter((notice) => notice.active && (notice.title || notice.body))
}

export function createDefaultPortalSettings(): DraftPortalSettings {
  return {
    showProductsCard: true,
    showFutureZone: false,
  }
}

export function normalizePortalSettings(input: unknown): DraftPortalSettings {
  const raw =
    input && typeof input === "object" ? (input as Partial<Record<keyof DraftPortalSettings, unknown>>) : {}
  return {
    // Configs saved before these toggles existed keep the products card visible.
    showProductsCard: raw.showProductsCard === false ? false : true,
    // The flexible zone is empty on purpose, so it stays hidden until admin enables it.
    showFutureZone: raw.showFutureZone === true,
  }
}

export function createDefaultDraftPageContent(): DraftPageContent {
  return {
    cards: createDefaultDraftHighlights(),
    info: createDefaultDraftPageInfo(),
    notices: createDefaultPortalNotices(),
    portal: createDefaultPortalSettings(),
  }
}

export function normalizeDraftPageContent(input: unknown): DraftPageContent {
  const raw =
    input && typeof input === "object"
      ? (input as { cards?: unknown; info?: unknown; notices?: unknown; portal?: unknown })
      : {}
  return {
    cards: normalizeDraftHighlights(raw.cards),
    info: normalizeDraftPageInfo(raw.info),
    notices: normalizePortalNotices(raw.notices),
    portal: normalizePortalSettings(raw.portal),
  }
}

export function getActiveDraftHighlights(cards: DraftHighlightCard[]): DraftHighlightCard[] {
  return cards.filter((card) => card.active)
}

export function hasDoctorInfo(info: DraftPageInfo): boolean {
  return info.doctors.length > 0
}

export function hasCompanyInfo(info: DraftPageInfo): boolean {
  return Boolean(info.company.name || info.company.description || info.company.imageUrl)
}

function getConfigPublicUrl() {
  const { data } = supabase.storage.from(ORDER_IMAGES_BUCKET).getPublicUrl(DRAFT_HIGHLIGHT_CONFIG_PATH)
  return data.publicUrl
}

export async function fetchDraftPageContent(): Promise<DraftPageContent> {
  const response = await fetch(`${getConfigPublicUrl()}?t=${Date.now()}`, { cache: "no-store" })
  if (!response.ok) return createDefaultDraftPageContent()
  try {
    const payload = (await response.json()) as { cards?: unknown; info?: unknown }
    return normalizeDraftPageContent(payload)
  } catch {
    return createDefaultDraftPageContent()
  }
}

export async function saveDraftPageContent(content: DraftPageContent): Promise<DraftPageContent> {
  const normalized = normalizeDraftPageContent(content)
  const payload = JSON.stringify({
    version: 4,
    updatedAt: new Date().toISOString(),
    cards: normalized.cards,
    info: normalized.info,
    notices: normalized.notices,
    portal: normalized.portal,
  })
  const { error } = await supabase.storage.from(ORDER_IMAGES_BUCKET).upload(
    DRAFT_HIGHLIGHT_CONFIG_PATH,
    new Blob([payload], { type: "application/json" }),
    { contentType: "application/json", cacheControl: "0", upsert: true },
  )
  if (error) {
    throw new Error(error.message || "Failed to save draft page content")
  }
  return normalized
}
