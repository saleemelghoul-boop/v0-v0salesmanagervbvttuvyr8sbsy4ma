"use client"

import { ChevronRight, Package } from "lucide-react"
import { FORAMEN_GROUP_IMAGES } from "@/lib/foramen-group-images"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"

const PRODUCT_THUMBNAILS = [
  FORAMEN_GROUP_IMAGES.toothbrushes,
  FORAMEN_GROUP_IMAGES.whitening,
  FORAMEN_GROUP_IMAGES.orthodontic,
  FORAMEN_GROUP_IMAGES["junior-kids"],
]

interface PortalProductsCardProps {
  onOpen: () => void
  className?: string
}

/** Compact card on the portal hero that opens the Foramen products catalog. */
export function PortalProductsCard({ onOpen, className }: PortalProductsCardProps) {
  const { t } = useLanguage()

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t("portal.productsCardAria")}
      className={cn(
        "group flex w-full max-w-sm items-center gap-3 rounded-2xl border border-border bg-card p-2.5 text-start shadow-[0_16px_34px_-26px_rgba(41,46,129,0.6)] transition hover:-translate-y-0.5 hover:border-brand-sky/70 hover:shadow-[0_20px_38px_-24px_rgba(41,46,129,0.65)] active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-cyan/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-3.5 sm:p-3",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="grid h-16 w-16 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-xl border border-border bg-brand-white sm:h-20 sm:w-20"
      >
        {PRODUCT_THUMBNAILS.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className="h-full w-full object-cover" />
        ))}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-[0.14em] text-accent-strong">
          <Package className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          FORAMEN
        </span>
        <span className="mt-0.5 block truncate text-base font-extrabold leading-tight text-primary sm:text-lg">
          {t("portal.productsCardTitle")}
        </span>
        <span className="mt-0.5 block text-pretty text-xs font-semibold leading-relaxed text-muted-foreground">
          {t("portal.productsCardSubtitle")}
        </span>
      </span>

      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary ring-1 ring-brand-sky/35 transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
      >
        <ChevronRight className="h-4 w-4 rtl:rotate-180" strokeWidth={2.5} />
      </span>
    </button>
  )
}
