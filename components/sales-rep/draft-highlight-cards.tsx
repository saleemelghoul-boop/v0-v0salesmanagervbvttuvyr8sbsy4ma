"use client"

import { useState } from "react"
import useSWR from "swr"
import { Waves } from "lucide-react"
import {
  createDefaultDraftPageContent,
  DRAFT_HIGHLIGHTS_SWR_KEY,
  fetchDraftPageContent,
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
    "water-tile group relative isolate flex w-full flex-col items-center overflow-hidden rounded-[1.25rem] border border-[#1B9AAA]/25 bg-gradient-to-br from-white/85 via-[#F5F8FB]/80 to-[#1B9AAA]/12 text-center shadow-[0_4px_16px_rgba(15,76,129,0.06)] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[#1B9AAA]/45 hover:shadow-[0_8px_24px_rgba(15,76,129,0.1)] dark:border-[#1B9AAA]/30 dark:from-[#0F2238]/75 dark:via-[#112A46]/65 dark:to-[#1B9AAA]/20 sm:rounded-[1.5rem]",
    isLarge
      ? "aspect-[16/11] justify-center gap-3 p-4 sm:aspect-[16/7] sm:gap-4 sm:p-6"
      : "aspect-[4/5] justify-between p-2.5 sm:aspect-[4/3] sm:p-3.5",
    showImage && "water-tile-image",
    onOpen &&
      "cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/40",
    className,
  )

  const iconBadgeClassName = cn(
    "relative z-10 flex items-center justify-center backdrop-blur-md transition-all duration-300 group-hover:scale-105",
    isLarge ? "h-16 w-16 rounded-[1.4rem] sm:h-20 sm:w-20 sm:rounded-[1.75rem]" : "h-10 w-10 rounded-2xl sm:h-11 sm:w-11",
    showImage
      ? "bg-brand-white/25 text-brand-white ring-2 ring-brand-white/70 dark:bg-brand-navy-deep/60 dark:ring-brand-white/80"
      : "bg-white/85 text-[#0F4C81] ring-1 ring-[#1B9AAA]/35 shadow-[0_2px_10px_rgba(15,76,129,0.08)] dark:bg-[#0F2238]/80 dark:text-[#7AD7E2] dark:ring-[#1B9AAA]/45",
  )

  const iconClassName = cn(isLarge ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6")

  const labelClassName = cn(
    "relative z-10 max-w-full rounded-full font-extrabold leading-[1.2]",
    isLarge
      ? "px-3.5 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-base"
      : "px-2 py-0.5 text-[11px] sm:whitespace-nowrap sm:px-2.5 sm:text-xs",
    showImage
      ? "bg-brand-navy-deep/60 text-brand-white backdrop-blur-md dark:bg-brand-navy-deep/85"
      : "bg-white/70 text-[#0F172A] backdrop-blur-sm dark:bg-[#0F2238]/65 dark:text-slate-100",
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
      {showImage && <span aria-hidden="true" className="draft-highlight-scrim absolute inset-0" />}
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
  const { data: content = createDefaultDraftPageContent() } = useSWR(
    DRAFT_HIGHLIGHTS_SWR_KEY,
    fetchDraftPageContent,
    {
      fallbackData: createDefaultDraftPageContent(),
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      refreshInterval: 30000,
      keepPreviousData: true,
    },
  )
  const activeCards = getActiveDraftHighlights(content.cards)
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const openCard = activeCards.find((card) => card.id === openCardId) ?? null

  if (activeCards.length === 0) return null

  return (
    <section
      className={cn(
        "rounded-[1.35rem] border border-[#DCE6F0] bg-gradient-to-br from-[#F5F8FB]/90 via-white/75 to-[#1B9AAA]/10 p-3 shadow-[0_4px_16px_rgba(15,76,129,0.06)] backdrop-blur-md dark:border-[#1B9AAA]/25 dark:from-[#0B192C]/80 dark:via-[#0F2238]/70 dark:to-[#1B9AAA]/15 sm:rounded-[1.6rem] sm:p-4",
        className,
      )}
      aria-labelledby="draft-highlights-heading"
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
        <h2
          id="draft-highlights-heading"
          className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-wide text-[#0F4C81] dark:text-[#7AD7E2]"
        >
          <Waves className="h-4 w-4 text-[#1B9AAA]" strokeWidth={2.5} aria-hidden="true" />
          {t("draftHighlights.heading")}
        </h2>
        <span className="hidden text-[11px] font-semibold text-[#475569] dark:text-slate-300 sm:inline">
          {t("draftHighlights.tapHint")}
        </span>
      </div>

      {activeCards.length === 1 ? (
        <DraftHighlightTile
          size="large"
          card={activeCards[0]}
          onOpen={() => setOpenCardId(activeCards[0].id)}
        />
      ) : (
        <ul
          className={cn(
            "grid gap-2.5 sm:gap-3.5",
            activeCards.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3",
          )}
        >
          {activeCards.map((card) => (
            <li key={card.id} className="min-w-0">
              <DraftHighlightTile card={card} onOpen={() => setOpenCardId(card.id)} />
            </li>
          ))}
        </ul>
      )}

      <DraftHighlightViewer open={Boolean(openCard)} card={openCard} onClose={() => setOpenCardId(null)} />
    </section>
  )
}
