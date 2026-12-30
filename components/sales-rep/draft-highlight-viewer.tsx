"use client"

import { useEffect, useRef, useState } from "react"
import { Maximize2, X } from "lucide-react"
import type { DraftHighlightCard } from "@/lib/draft-highlights"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { useLanguage } from "@/lib/language-context"
import { ImageLightbox } from "@/components/ui/image-lightbox"
import { DRAFT_HIGHLIGHT_ICONS, DRAFT_HIGHLIGHT_KIND_LABEL_KEYS } from "@/components/sales-rep/draft-highlight-visuals"

interface DraftHighlightViewerProps {
  open: boolean
  card: DraftHighlightCard | null
  onClose: () => void
}

export function DraftHighlightViewer({ open, card, onClose }: DraftHighlightViewerProps) {
  const { t, language } = useLanguage()
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const lightboxOpenRef = useRef(lightboxOpen)
  lightboxOpenRef.current = lightboxOpen

  useHistoryOverlay(open, () => onCloseRef.current(), "draft-highlight-viewer")
  useHistoryOverlay(open && lightboxOpen, () => setLightboxOpen(false), "draft-highlight-lightbox")

  useEffect(() => {
    if (!open) setLightboxOpen(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    // Capture phase so Escape closes only the card and never the draft picker behind it.
    // While the image lightbox is above this card, let the lightbox handle Escape instead.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || lightboxOpenRef.current) return
      event.preventDefault()
      event.stopPropagation()
      onCloseRef.current()
    }
    window.addEventListener("keydown", handleKeyDown, true)
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true)
      previousFocus?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open || !card) return null

  const Icon = DRAFT_HIGHLIGHT_ICONS[card.kind]
  const label = t(DRAFT_HIGHLIGHT_KIND_LABEL_KEYS[card.kind])
  const showImage = Boolean(card.imageUrl) && failedUrl !== card.imageUrl
  const description = card.description.trim()

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-highlight-viewer-title"
      dir={language === "ar" ? "rtl" : "ltr"}
      className="draft-highlight-backdrop draft-highlight-viewer-enter fixed inset-0 z-[95] flex flex-col overflow-hidden text-brand-white outline-none"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.85rem)] sm:px-6">
        <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-brand-white/25 bg-brand-white/10 px-3.5 py-2 text-xs font-extrabold text-brand-white backdrop-blur-md sm:text-sm">
          <Icon className="h-5 w-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          <span id="draft-highlight-viewer-title" className="truncate">
            {label}
          </span>
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={() => onCloseRef.current()}
          aria-label={t("draftHighlights.close")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-white/25 bg-brand-white/10 text-brand-white backdrop-blur-md transition hover:bg-brand-white/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/50 active:scale-95"
        >
          <X className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 sm:gap-5">
          <div className="flex justify-center overflow-hidden rounded-[1.9rem] border border-brand-white/20 bg-brand-white/10 p-1.5 shadow-[0_28px_60px_-30px_rgba(0,0,0,0.7)] sm:p-2.5">
            {showImage ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={t("draftHighlights.openImage")}
                className="group/image relative block cursor-zoom-in overflow-hidden rounded-[1.5rem] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={card.imageUrl}
                  alt={label}
                  onError={() => setFailedUrl(card.imageUrl)}
                  className="block h-auto max-h-[56dvh] w-auto max-w-full rounded-[1.5rem] object-contain"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-brand-white/25 bg-brand-navy-deep/60 text-brand-white backdrop-blur-md transition group-hover/image:bg-brand-navy-deep/85"
                >
                  <Maximize2 className="h-4 w-4" strokeWidth={2.25} />
                </span>
              </button>
            ) : (
              <div className="flex w-full flex-col items-center justify-center gap-3 rounded-[1.5rem] bg-brand-navy-deep/30 px-6 py-14 text-center sm:py-20">
                <span className="flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-brand-white/15 text-brand-white ring-2 ring-brand-white/45">
                  <Icon className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={2.1} aria-hidden="true" />
                </span>
                <p className="max-w-xs text-sm font-bold leading-relaxed text-brand-white/80">
                  {t("draftHighlights.noImage")}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-[1.6rem] border border-brand-white/20 bg-brand-white/10 p-4 backdrop-blur-md sm:p-5">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="text-[11px] font-extrabold tracking-wide text-brand-cyan">{label}</p>
              {showImage && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-white/75">
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                  {t("draftHighlights.imageHint")}
                </span>
              )}
            </div>
            <p
              className="whitespace-pre-wrap text-pretty text-[15px] font-medium leading-relaxed text-brand-white/95"
              dir="auto"
            >
              {description || t("draftHighlights.emptyDescription")}
            </p>
          </div>
        </div>
      </div>

      <ImageLightbox
        isOpen={lightboxOpen && showImage}
        imageUrl={card.imageUrl}
        onClose={() => setLightboxOpen(false)}
        alt={label}
      />
    </div>
  )
}
