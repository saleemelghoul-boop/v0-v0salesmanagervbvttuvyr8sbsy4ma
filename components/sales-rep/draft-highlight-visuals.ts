import { BadgePercent, Clock, Sparkles } from "lucide-react"
import type { DraftHighlightKind } from "@/lib/draft-highlights"

export const DRAFT_HIGHLIGHT_ICONS: Record<DraftHighlightKind, typeof Clock> = {
  coming_soon: Clock,
  new_arrival: Sparkles,
  offer: BadgePercent,
}

export const DRAFT_HIGHLIGHT_KIND_LABEL_KEYS: Record<DraftHighlightKind, string> = {
  coming_soon: "draftHighlights.kind.coming_soon",
  new_arrival: "draftHighlights.kind.new_arrival",
  offer: "draftHighlights.kind.offer",
}

export const DRAFT_HIGHLIGHT_KIND_OPTION_KEYS: Record<DraftHighlightKind, string> = {
  coming_soon: "draftHighlights.option.coming_soon",
  new_arrival: "draftHighlights.option.new_arrival",
  offer: "draftHighlights.option.offer",
}
