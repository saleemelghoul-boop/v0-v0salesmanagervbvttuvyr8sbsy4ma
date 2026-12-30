"use client"

import { Building2, UserRound } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { OrderSource } from "@/lib/order-source"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"

interface OrderSourceBadgeProps {
  source: OrderSource
  className?: string
}

export function OrderSourceBadge({ source, className }: OrderSourceBadgeProps) {
  const { t } = useLanguage()
  const isCenter = source === "dental_center"
  const Icon = isCenter ? Building2 : UserRound

  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[11px]",
        isCenter
          ? "border-accent/40 bg-accent/10 text-accent-strong"
          : "border-primary/25 bg-primary/10 text-primary",
        className,
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {isCenter ? t("orders.sourceDentalCenter") : t("orders.sourceRep")}
    </Badge>
  )
}
