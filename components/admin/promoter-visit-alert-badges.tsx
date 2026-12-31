import { AlertTriangle, Copy, Zap } from "lucide-react"
import type { VisitAlert, VisitAlertKind } from "@/lib/promoter-visit-integrity"
import { cn } from "@/lib/utils"

const ALERT_STYLES: Record<VisitAlertKind, { className: string; icon: typeof Zap }> = {
  out_of_range: {
    className: "bg-destructive/10 text-destructive ring-destructive/20",
    icon: AlertTriangle,
  },
  quick_pass: {
    className: "bg-accent-soft text-accent-strong ring-accent/25",
    icon: Zap,
  },
  duplicate: {
    className: "bg-primary/10 text-primary ring-primary/20",
    icon: Copy,
  },
}

interface PromoterVisitAlertBadgesProps {
  alerts: VisitAlert[]
  className?: string
}

export function PromoterVisitAlertBadges({ alerts, className }: PromoterVisitAlertBadgesProps) {
  if (alerts.length === 0) return null

  return (
    <ul className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {alerts.map((alert) => {
        const style = ALERT_STYLES[alert.kind]
        const Icon = style.icon
        return (
          <li key={alert.kind}>
            <span
              title={alert.detail}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ring-1",
                style.className,
              )}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {alert.label}
              <span className="sr-only">: {alert.detail}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
