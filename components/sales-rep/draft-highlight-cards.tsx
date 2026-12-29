"use client"

import { useState } from "react"
import useSWR from "swr"
import { Waves } from "lucide-react"
import {
  createDefaultDraftHighlights,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftHighlights,
  getActiveDraftHighlights,
  type DraftHighlightCard,
} from "@/lib/draft-highlights"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { DraftHighlightViewer } from "@/components/sales-rep/draft-highlight-viewer"
import { DRAFT_HIGHLIGHT_ICONS, DRAFT_HIGHLIGHT_KIND_LABEL_KEYS } from "@/components/sales-rep/draft-highlight-visuals"

export function DraftHighlightTile({
  card,
  onOpen,
  className,
  size = "default",
}: {
  card: DraftHighlightCard
  onOpen?: () => void
  className?: string
  size?: "default" | "large"
}) {
  const { t } = useLanguage()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const Icon = DRAFT_HIGHLIGHT_ICONS[card.kind]
  const label = t(DRAFT_HIGHLIGHT_KIND_LABEL_KEYS[card.kind])
  const showImage = Boolean(card.imageUrl) && failedUrl !== card.imageUrl
  const isLarge = size === "large"

  const tileClassName = cn(
    "water-tile group relative isolate flex w-full flex-col items-center overflow-hidden rounded-[1.35rem] border border-border text-center sm:rounded-[1.6rem]",
    isLarge
      ? "aspect-[16/11] justify-center gap-3 p-4 sm:aspect-[16/7] sm:gap-4 sm:p-6"
      : "aspect-[4/5] justify-between p-1.5 sm:aspect-[4/3] sm:p-3",
    showImage && "water-tile-image",
    onOpen &&
      "cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/40",
    className,
  )

  const iconBadgeClassName = cn(
    "relative z-10 flex items-center justify-center backdrop-blur-sm transition-colors",
    isLarge ? "h-16 w-16 rounded-[1.4rem] sm:h-20 sm:w-20 sm:rounded-[1.75rem]" : "h-9 w-9 rounded-2xl sm:h-11 sm:w-11",
    showImage
      ? "bg-brand-white/25 text-brand-white ring-2 ring-brand-white/70"
      : "bg-card text-primary ring-2 ring-accent/60 shadow-sm",
  )

  const iconClassName = cn(isLarge ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6")

  const labelClassName = cn(
    "relative z-10 max-w-full rounded-full font-extrabold leading-[1.2]",
    isLarge
      ? "px-3.5 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-base"
      : "px-1.5 py-0.5 text-[10px] sm:whitespace-nowrap sm:px-2.5 sm:text-xs",
    showImage ? "bg-brand-navy-deep/60 text-brand-white backdrop-blur-md" : "text-foreground",
  )

  const body = (
    <>
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.imageUrl}
          alt=""
          aria-hidden="true"
          loading="lazy"
          onError={() => setFailedUrl(card.imageUrl)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
        />
      )}
      {showImage && (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-brand-navy-deep/85 via-brand-navy/20 to-brand-navy-deep/10"
        />
      )}
      <span className={iconBadgeClassName}>
        <Icon className={iconClassName} strokeWidth={isLarge ? 2.1 : 2.25} aria-hidden="true" />
      </span>
      <span className={labelClassName}>{label}</span>
    </>
  )

  if (!onOpen) {
    return (
      <span className={tileClassName} aria-hidden="true">
        {body}
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${label} — ${t("draftHighlights.openCard")}`}
      className={tileClassName}
    >
      {body}
    </button>
  )
}

export function DraftHighlightCards({ className }: { className?: string }) {
  const { t } = useLanguage()
  const { data: cards = createDefaultDraftHighlights() } = useSWR(DRAFT_HIGHLIGHTS_SWR_KEY, fetchDraftHighlights, {
    fallbackData: createDefaultDraftHighlights(),
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    refreshInterval: 30000,
    keepPreviousData: true,
  })
  const activeCards = getActiveDraftHighlights(cards)
  const [activeCardId, setActiveCardId] = useState<string | null>(null)
  const activeCard = activeCards.find((card) => card.id === activeCardId) ?? null

  if (activeCards.length === 0) return null

  return (
    <section className={cn(className)} aria-labelledby="draft-highlights-heading">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2
          id="draft-highlights-heading"
          className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-wide text-primary"
        >
          <Waves className="h-4 w-4 text-accent-strong" strokeWidth={2.5} aria-hidden="true" />
          {t("draftHighlights.heading")}
        </h2>
        <span className="hidden text-[11px] font-semibold text-muted-foreground sm:inline">
          {t("draftHighlights.tapHint")}
        </span>
      </div>

      {activeCards.length === 1 ? (
        <DraftHighlightTile
          size="large"
          card={activeCards[0]}
          onOpen={() => setActiveCardId(activeCards[0].id)}
        />
      ) : (
        <ul
          className={cn(
            "grid gap-1.5 sm:gap-3",
            activeCards.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3",
          )}
        >
          {activeCards.map((card) => (
            <li key={card.id} className="min-w-0">
              <DraftHighlightTile card={card} onOpen={() => setActiveCardId(card.id)} />
            </li>
          ))}
        </ul>
      )}

      <DraftHighlightViewer
        open={Boolean(activeCard)}
        card={activeCard}
        onClose={() => setActiveCardId(null)}
      />
    </section>
  )
}
