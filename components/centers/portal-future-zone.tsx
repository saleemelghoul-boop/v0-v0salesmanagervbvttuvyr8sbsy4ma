"use client"

import { LayoutGrid } from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"

/** Intentionally empty, flexible area kept for future portal sections. */
export function PortalFutureZone({ className }: { className?: string }) {
  const { t } = useLanguage()

  return (
    <section
      aria-labelledby="portal-zone-future"
      className={cn(
        "relative rounded-[1.75rem] border border-dashed border-border bg-card/50 p-4 sm:p-6",
        className,
      )}
    >
      <header className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border">
          <LayoutGrid className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <h2
          id="portal-zone-future"
          className="text-base font-extrabold leading-tight text-muted-foreground sm:text-lg"
        >
          {t("portal.futureTitle")}
        </h2>
      </header>
      <div className="flex min-h-[170px] items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/40 px-4 py-8 text-center sm:min-h-[220px]">
        <p className="max-w-md text-pretty text-xs font-semibold leading-relaxed text-muted-foreground/80 sm:text-sm">
          {t("portal.futureHint")}
        </p>
      </div>
    </section>
  )
}
