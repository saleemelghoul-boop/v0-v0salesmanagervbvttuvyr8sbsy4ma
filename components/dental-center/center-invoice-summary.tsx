"use client"

import { Info } from "lucide-react"
import type { OrderLineItem } from "@/lib/database"
import { formatDl, getIndicativeTotal } from "@/lib/dental-center"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"

interface CenterInvoiceSummaryProps {
  centerName: string
  items: OrderLineItem[]
  total?: number | null
  className?: string
}

export function CenterInvoiceSummary({ centerName, items, total, className }: CenterInvoiceSummaryProps) {
  const { t } = useLanguage()
  const visibleItems = items.filter((item) => item.quantity > 0)
  const indicativeTotal = typeof total === "number" && Number.isFinite(total) ? total : getIndicativeTotal(visibleItems)

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-card", className)}>
      <div className="border-b border-border bg-primary/[0.04] px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">{t("center.indicativeInvoice")}</p>
        <p className="mt-1 text-lg font-extrabold text-foreground">{centerName || t("center.centerLabel")}</p>
      </div>

      <div className="space-y-3 p-4">
        {visibleItems.length === 0 ? (
          <p className="rounded-xl bg-secondary/50 px-3 py-4 text-center text-sm text-muted-foreground">
            {t("center.noItems")}
          </p>
        ) : (
          <ul className="divide-y divide-border/70">
            {visibleItems.map((item, index) => {
              const price = typeof item.price === "number" && Number.isFinite(item.price) ? item.price : 0
              const lineTotal = price * item.quantity
              const mixedParts = (item.mixedQuantities ?? []).filter((part) => part.quantity > 0)
              const code = item.variantCode || item.code

              return (
                <li key={`${item.productId}-${index}`} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug text-card-foreground" dir="auto">
                      {item.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                      {mixedParts.length > 0 ? (
                        mixedParts.map((part, partIndex) => (
                          <span
                            key={`${part.code ?? part.label}-${partIndex}`}
                            className="rounded-md bg-secondary px-1.5 py-0.5 text-secondary-foreground"
                          >
                            {part.label}
                            {part.code ? ` (${part.code})` : ""}: {part.quantity}
                          </span>
                        ))
                      ) : (
                        <>
                          {code && (
                            <span className="numeric rounded bg-secondary px-1.5 py-0.5 font-mono font-bold text-secondary-foreground">
                              {code}
                            </span>
                          )}
                          {item.variantLabel && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-primary">
                              {item.variantLabel}
                            </span>
                          )}
                        </>
                      )}
                      {item.unit && <span>{item.unit}</span>}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-muted-foreground">
                      <span className="numeric" dir="ltr">
                        {item.quantity} × {formatDl(price)}
                      </span>
                    </p>
                  </div>
                  <span className="numeric shrink-0 text-sm font-extrabold text-foreground" dir="ltr">
                    {formatDl(lineTotal)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
          <span className="text-sm font-bold text-foreground">{t("center.indicativeTotal")}</span>
          <span className="numeric text-lg font-extrabold text-primary" dir="ltr">
            {formatDl(indicativeTotal)}
          </span>
        </div>

        <p className="flex items-start gap-2 rounded-xl bg-secondary/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t("center.indicativeNotice")}</span>
        </p>
      </div>
    </div>
  )
}
