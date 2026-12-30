import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface PortalZoneEmptyProps {
  icon: LucideIcon
  message: string
  hint?: string
  className?: string
}

export function PortalZoneEmpty({ icon: Icon, message, hint, className }: PortalZoneEmptyProps) {
  return (
    <div
      className={cn(
        "flex min-h-[190px] flex-1 flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border bg-muted/60 px-4 py-8 text-center sm:min-h-[240px]",
        className,
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary/70 ring-1 ring-brand-sky/25">
        <Icon className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <p className="max-w-sm text-pretty text-sm font-bold text-muted-foreground">{message}</p>
      {hint && (
        <p className="max-w-sm text-pretty text-xs font-medium leading-relaxed text-muted-foreground/80">
          {hint}
        </p>
      )}
    </div>
  )
}
