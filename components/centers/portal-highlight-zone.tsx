"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import {
  getActiveDraftHighlights,
  type DraftHighlightCard,
  type DraftHighlightKind,
} from "@/lib/draft-highlights"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { DraftHighlightTile } from "@/components/sales-rep/draft-highlight-cards"
import { DraftHighlightViewer } from "@/components/sales-rep/draft-highlight-viewer"
import {
  DRAFT_HIGHLIGHT_ICONS,
  DRAFT_HIGHLIGHT_KIND_LABEL_KEYS,
} from "@/components/sales-rep/draft-highlight-visuals"
import { PortalZoneEmpty } from "@/components/centers/portal-zone-empty"

interface PortalHighlightZoneProps {
  cards: DraftHighlightCard[]
  kind: DraftHighlightKind
  hintKey: string
  emptyKey: string
  className?: string
  gridClassName?: string
}

/** Large dedicated area for one highlight kind ("new arrivals", "coming soon", "offers"). */
export function PortalHighlightZone({
  cards,
  kind,
  hintKey,
  emptyKey,
  className,
  gridClassName,
}: PortalHighlightZoneProps) {
  const { t } = useLanguage()
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const kindCards = getActiveDraftHighlights(cards).filter((card) => card.kind === kind)
  const openCard = kindCards.find((card) => card.id === openCardId) ?? null
  const Icon = DRAFT_HIGHLIGHT_ICONS[kind]
  const headingId = `portal-zone-${kind}`

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "relative flex flex-col rounded-[1.75rem] border border-border bg-card p-4 shadow-[0_18px_40px_-34px_rgba(41,46,129,0.55)] sm:p-6",
        className,
      )}
    >
      <header className="mb-4 flex items-start justify-between gap-3 sm:mb-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary ring-1 ring-brand-sky/35 sm:h-12 sm:w-12">
            <Icon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.25} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id={headingId}
              className="text-lg font-extrabold leading-tight text-primary sm:text-xl"
            >
              {t(DRAFT_HIGHLIGHT_KIND_LABEL_KEYS[kind])}
            </h2>
            <p className="mt-0.5 text-xs font-semibold leading-relaxed text-muted-foreground sm:text-[13px]">
              {t(hintKey)}
            </p>
          </div>
        </div>
        {kindCards.length > 0 && (
          <span className="numeric shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-extrabold text-secondary-foreground">
            {kindCards.length}
          </span>
        )}
      </header>

      {kindCards.length === 0 ? (
        <PortalZoneEmpty icon={Icon} message={t(emptyKey)} hint={t("portal.empty.hint")} />
      ) : kindCards.length === 1 ? (
        <DraftHighlightTile
          size="large"
          card={kindCards[0]}
          onOpen={() => setOpenCardId(kindCards[0].id)}
        />
      ) : (
        <ul className={cn("grid flex-1 gap-2 sm:gap-3", gridClassName ?? "sm:grid-cols-2")}>
          {kindCards.map((card) => (
            <li key={card.id} className="min-w-0">
              <DraftHighlightTile size="large" card={card} onOpen={() => setOpenCardId(card.id)} />
            </li>
          ))}
        </ul>
      )}

      {typeof document !== "undefined" &&
        createPortal(
          <DraftHighlightViewer
            open={Boolean(openCard)}
            card={openCard}
            onClose={() => setOpenCardId(null)}
          />,
          document.body,
        )}
    </section>
  )
}
