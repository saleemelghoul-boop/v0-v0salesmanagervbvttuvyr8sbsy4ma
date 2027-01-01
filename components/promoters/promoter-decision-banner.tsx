"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Briefcase, CalendarDays, CheckCircle2, Loader2, X, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  acknowledgePromoterLeaveRequest,
  formatVisitDateTime,
  getPromoterLeaveRequestsFor,
  PROMOTER_APPROVED_DAY_VISIT_CREDIT,
  type PromoterIdentity,
} from "@/lib/promoter-visits"

const KIND_LABEL: Record<"leave" | "assignment", string> = {
  leave: "إجازة",
  assignment: "تكليف ميداني / مؤتمر",
}

function formatDays(days: number): string {
  if (days === 1) return "يوم واحد"
  if (days === 2) return "يومان"
  if (days <= 10) return `${days} أيام`
  return `${days} يوماً`
}

export function PromoterDecisionBanner({ identity }: { identity: PromoterIdentity }) {
  const { data, mutate } = useSWR(
    ["promoter-latest-decision", identity.phone],
    () => getPromoterLeaveRequestsFor(identity),
    { revalidateOnFocus: true, refreshInterval: 60000, dedupingInterval: 0 },
  )
  const [dismissing, setDismissing] = useState(false)
  const [dismissedIds, setDismissedIds] = useState<string[]>([])

  const latestDecision = useMemo(() => {
    const decided = (data ?? []).filter(
      (request) => request.status !== "pending" && Boolean(request.reviewedAt),
    )
    decided.sort(
      (a, b) => new Date(b.reviewedAt as string).getTime() - new Date(a.reviewedAt as string).getTime(),
    )
    return decided[0] ?? null
  }, [data])

  if (!latestDecision || latestDecision.acknowledged || dismissedIds.includes(latestDecision.id)) {
    return null
  }

  const request = latestDecision
  const isApproved = request.status === "approved"
  const credit = request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT
  const KindIcon = request.kind === "assignment" ? Briefcase : CalendarDays

  const handleDismiss = async () => {
    if (dismissing) return
    setDismissing(true)
    setDismissedIds((ids) => [...ids, request.id])
    try {
      await acknowledgePromoterLeaveRequest(request.id)
      await mutate()
    } catch (error) {
      console.error("[v0] Error acknowledging promoter decision:", error)
      setDismissedIds((ids) => ids.filter((id) => id !== request.id))
      toast.error(error instanceof Error ? error.message : "تعذر تأكيد قراءة القرار. حاول مرة أخرى.")
    } finally {
      setDismissing(false)
    }
  }

  return (
    <section
      role="status"
      aria-label="آخر قرار من الإدارة على طلباتك"
      className={cn(
        "mb-5 rounded-2xl border px-4 py-3.5",
        isApproved ? "border-accent/30 bg-accent-soft" : "border-destructive/25 bg-destructive/5",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl",
            isApproved ? "bg-card text-accent-strong" : "bg-card text-destructive",
          )}
        >
          {isApproved ? (
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <XCircle className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
          )}
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-extrabold text-muted-foreground">آخر قرار من الإدارة على طلبك</p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-extrabold text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <KindIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {KIND_LABEL[request.kind]}
            </span>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="numeric font-bold text-muted-foreground">{formatDays(request.days)}</span>
          </p>
          <p className={cn("text-sm font-extrabold", isApproved ? "text-accent-strong" : "text-destructive")}>
            {isApproved ? (
              <>
                تمت الموافقة <span className="numeric">+{credit}</span> زيارة
              </>
            ) : (
              "تم الرفض"
            )}
          </p>
          {!isApproved && request.reason ? (
            <p className="text-xs leading-relaxed text-muted-foreground">السبب: {request.reason}</p>
          ) : null}
          {request.reviewedAt ? (
            <p className="text-[11px] text-muted-foreground">{formatVisitDateTime(request.reviewedAt)}</p>
          ) : null}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void handleDismiss()}
          disabled={dismissing}
          aria-label="إغلاق التنبيه وتأكيد قراءة القرار"
          className="shrink-0 rounded-full border-border bg-card px-3 font-extrabold text-foreground hover:bg-muted"
        >
          {dismissing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          تمت القراءة
        </Button>
      </div>
    </section>
  )
}
