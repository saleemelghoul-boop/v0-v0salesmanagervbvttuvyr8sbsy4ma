"use client"

import { useState } from "react"
import useSWR from "swr"
import { Waves } from "lucide-react"
import {
  createDefaultDraftHighlights,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftHighlights,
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
}: {
  card: DraftHighlightCard
  onOpen?: () => void
  className?: string
}) {
  const { t } = useLanguage()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const Icon = DRAFT_HIGHLIGHT_ICONS[card.kind]
  const label = t(DRAFT_HIGHLIGHT_KIND_LABEL_KEYS[card.kind])
  const showImage = Boolean(card.imageUrl) && failedUrl !== card.imageUrl

  const tileClassName = cn(
    "water-tile group relative isolate flex aspect-[4/5] w-full flex-col items-center justify-between overflow-hidden rounded-[1.35rem] border border-border p-1.5 text-center sm:aspect-[4/3] sm:rounded-[1.6rem] sm:p-3",
    showImage && "water-tile-image",
    onOpen &&
      "cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/40",
    className,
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
      <span
        className={cn(
          "relative z-10 flex h-8 w-8 items-center justify-center rounded-2xl backdrop-blur-sm transition-colors sm:h-11 sm:w-11",
          showImage
            ? "bg-brand-white/25 text-brand-white ring-1 ring-brand-white/45"
            : "bg-brand-white/80 text-brand-navy ring-1 ring-brand-cyan/35",
        )}
      >
        <Icon className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.15} aria-hidden="true" />
      </span>
      <span
        className={cn(
          "relative z-10 max-w-full rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-[1.2] sm:whitespace-nowrap sm:px-2.5 sm:text-xs",
          showImage
            ? "bg-brand-navy-deep/60 text-brand-white backdrop-blur-md"
            : "text-foreground",
        )}
      >
        {label}
      </span>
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
    refreshInterval: 60000,
  })
  const [activeCardId, setActiveCardId] = useState<string | null>(null)
  const activeCard = cards.find((card) => card.id === activeCardId) ?? null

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

      <ul className="grid grid-cols-5 gap-1.5 sm:gap-3">
        {cards.map((card) => (
          <li key={card.id} className="min-w-0">
            <DraftHighlightTile card={card} onOpen={() => setActiveCardId(card.id)} />
          </li>
        ))}
      </ul>

      <DraftHighlightViewer
        open={Boolean(activeCard)}
        card={activeCard}
        onClose={() => setActiveCardId(null)}
      />
    </section>
  )
}
