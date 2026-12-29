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

// The cards config lives as a JSON object in the shared public bucket, so the
// feature works with the storage policies the app already has (no DB migration).
export const DRAFT_HIGHLIGHT_CONFIG_PATH = "draft-highlights/config.json"
export const DRAFT_HIGHLIGHT_IMAGE_FOLDER = "draft-highlights/cards"

function isDraftHighlightKind(value: unknown): value is DraftHighlightKind {
  return typeof value === "string" && (DRAFT_HIGHLIGHT_KINDS as readonly string[]).includes(value)
}

function normalizeImageUrl(value: unknown): string {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  return trimmed.startsWith("https://") ? trimmed : ""
}

export function createDefaultDraftHighlights(): DraftHighlightCard[] {
  return DRAFT_HIGHLIGHT_SLOTS.map((slot) => ({
    id: slot.id,
    kind: slot.defaultKind,
    imageUrl: "",
    description: "",
    active: slot.id === "slot-1",
  }))
}

export function normalizeDraftHighlights(input: unknown): DraftHighlightCard[] {
  const source = Array.isArray(input) ? input : []
  const findRaw = (id: DraftHighlightSlotId) =>
    source.find(
      (item): item is Partial<Record<keyof DraftHighlightCard, unknown>> =>
        Boolean(item) && typeof item === "object" && (item as { id?: unknown }).id === id,
    )

  const cards = DRAFT_HIGHLIGHT_SLOTS.map((slot) => {
    const raw = findRaw(slot.id)
    const kind = slot.fixedKind ?? (isDraftHighlightKind(raw?.kind) ? raw.kind : slot.defaultKind)
    const description = typeof raw?.description === "string" ? raw.description.trim() : ""
    return {
      id: slot.id,
      kind,
      imageUrl: normalizeImageUrl(raw?.imageUrl),
      description: description.slice(0, DRAFT_HIGHLIGHT_DESCRIPTION_MAX_LENGTH),
    }
  })

  // Only one card may be active at a time. Configs saved before activation
  // existed have no `active` field: feature the first card that has content.
  const hasExplicitActive = cards.some((card) => typeof findRaw(card.id)?.active === "boolean")
  const activeId = hasExplicitActive
    ? cards.find((card) => findRaw(card.id)?.active === true)?.id ?? null
    : (cards.find((card) => card.imageUrl || card.description) ?? cards[0])?.id ?? null

  return cards.map((card) => ({ ...card, active: card.id === activeId }))
}

export function getActiveDraftHighlights(cards: DraftHighlightCard[]): DraftHighlightCard[] {
  return cards.filter((card) => card.active).slice(0, 1)
}

function getConfigPublicUrl() {
  const { data } = supabase.storage.from(ORDER_IMAGES_BUCKET).getPublicUrl(DRAFT_HIGHLIGHT_CONFIG_PATH)
  return data.publicUrl
}

export async function fetchDraftHighlights(): Promise<DraftHighlightCard[]> {
  const response = await fetch(`${getConfigPublicUrl()}?t=${Date.now()}`, { cache: "no-store" })
  if (!response.ok) return createDefaultDraftHighlights()
  try {
    const payload = (await response.json()) as { cards?: unknown }
    return normalizeDraftHighlights(payload?.cards)
  } catch {
    return createDefaultDraftHighlights()
  }
}

export async function saveDraftHighlights(cards: DraftHighlightCard[]): Promise<DraftHighlightCard[]> {
  const normalized = normalizeDraftHighlights(cards)
  const payload = JSON.stringify({
    version: 1,
    updatedAt: new Date().toISOString(),
    cards: normalized,
  })
  const { error } = await supabase.storage.from(ORDER_IMAGES_BUCKET).upload(
    DRAFT_HIGHLIGHT_CONFIG_PATH,
    new Blob([payload], { type: "application/json" }),
    { contentType: "application/json", cacheControl: "0", upsert: true },
  )
  if (error) {
    throw new Error(error.message || "Failed to save draft highlights")
  }
  return normalized
}
