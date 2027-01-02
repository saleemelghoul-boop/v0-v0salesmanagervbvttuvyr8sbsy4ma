"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Bell, Briefcase, CalendarDays, CheckCircle2, Check, CheckCheck, Eye, EyeOff, Loader2, X, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  acknowledgePromoterDecisionNotification,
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
  const [showHistory, setShowHistory] = useState(false)
  const [hideRead, setHideRead] = useState(true)
  const { data, mutate } = useSWR(
    ["promoter-latest-decision", identity.phone, showHistory],
    () => getPromoterLeaveRequestsFor(identity, showHistory ? 200 : 2),
    { revalidateOnFocus: false, refreshInterval: 0, dedupingInterval: 30000 },
  )
  const [dismissing, setDismissing] = useState(false)
  const [readingId, setReadingId] = useState<string | null>(null)
  const [markingAllRead, setMarkingAllRead] = useState(false)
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

  const request = latestDecision
  const isApproved = request?.status === "approved"
  const credit = request ? request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT : 0
  const KindIcon = request?.kind === "assignment" ? Briefcase : CalendarDays
  const showBanner = Boolean(request && !request.acknowledged && !dismissedIds.includes(request.id))
  const decisionNotifications = useMemo(
    () =>
      (data ?? [])
        .filter((item) => item.status !== "pending" && Boolean(item.reviewedAt))
        .sort((a, b) => new Date(b.reviewedAt as string).getTime() - new Date(a.reviewedAt as string).getTime()),
    [data],
  )
  const unreadNotifications = decisionNotifications.filter((item) => !item.notificationRead)
  const unreadCount = unreadNotifications.length
  const visibleNotifications = hideRead
    ? decisionNotifications.filter((item) => !item.notificationRead)
    : decisionNotifications

  const handleMarkAllRead = async () => {
    if (markingAllRead || unreadNotifications.length === 0) return
    setMarkingAllRead(true)
    try {
      await Promise.all(unreadNotifications.map((notification) =>
        acknowledgePromoterDecisionNotification(notification.id, identity),
      ))
      await mutate()
      toast.success("تم تأكيد قراءة الإشعارات الظاهرة")
    } catch (error) {
      console.error("[v0] Error marking promoter decision notifications as read:", error)
      toast.error(error instanceof Error ? error.message : "تعذر تأكيد قراءة الإشعارات. حاول مرة أخرى.")
    } finally {
      setMarkingAllRead(false)
    }
  }

  const handleDismiss = async () => {
    if (!request || dismissing) return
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

  const handleMarkRead = async (notification: (typeof decisionNotifications)[number]) => {
    if (notification.notificationRead || readingId) return
    setReadingId(notification.id)
    try {
      await acknowledgePromoterDecisionNotification(notification.id, identity)
      await mutate()
      toast.success("تم تأكيد قراءة الإشعار")
    } catch (error) {
      console.error("[v0] Error marking promoter decision notification as read:", error)
      toast.error(error instanceof Error ? error.message : "تعذر تأكيد قراءة الإشعار. حاول مرة أخرى.")
    } finally {
      setReadingId(null)
    }
  }

  return (
    <>
      {decisionNotifications.length > 0 ? (
        <section aria-labelledby="promoter-decision-notifications-title" className="mb-5 rounded-2xl border border-border bg-card p-4 shadow-sm">
          <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 id="promoter-decision-notifications-title" className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
                إشعارات القرارات
              </h2>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground" aria-live="polite">
                {unreadCount > 0 ? `${unreadCount} غير مقروء` : "كلها مقروءة"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setHideRead((hidden) => !hidden)}
                className="h-8 rounded-full px-3 text-xs font-bold"
                aria-pressed={hideRead}
              >
                {hideRead ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
                {hideRead ? "إظهار المقروءة" : "إخفاء المقروءة"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleMarkAllRead()}
                disabled={markingAllRead || unreadCount === 0}
                className="h-8 rounded-full px-3 text-xs font-bold"
              >
                {markingAllRead ? <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <CheckCheck data-icon="inline-start" aria-hidden="true" />}
                تعيين الكل كمقروء
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  const nextShowHistory = !showHistory
                  setShowHistory(nextShowHistory)
                  setHideRead(!nextShowHistory)
                }}
                className="h-8 rounded-full px-3 text-xs font-bold"
                aria-expanded={showHistory}
              >
                {showHistory ? "إخفاء السجل" : "عرض المقروءة / السجل"}
              </Button>
            </div>
          </header>
          {visibleNotifications.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {visibleNotifications.map((notification) => {
              const approved = notification.status === "approved"
              return (
                <li
                  key={notification.id}
                  className={cn(
                    "rounded-xl border p-3",
                    notification.notificationRead ? "border-border bg-muted/30" : "border-primary/30 bg-primary/5",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-card", approved ? "text-accent-strong" : "text-destructive")}>
                      {approved ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-foreground">
                        {approved ? "تمت الموافقة على طلبك" : "تم رفض طلبك"} — {KIND_LABEL[notification.kind]}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        المدة: {formatDays(notification.days)}
                        {approved ? ` · أضيفت ${notification.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT} زيارات إلى التارجت` : ""}
                      </p>
                      {!approved ? (
                        <p className="mt-2 rounded-lg border border-destructive/15 bg-destructive/5 px-3 py-2 text-sm leading-relaxed text-destructive">
                          <span className="font-extrabold">سبب الرفض: </span>
                          {notification.rejectionReason || "لم يُذكر سبب الرفض من الإدارة."}
                        </p>
                      ) : null}
                      {notification.reviewedAt ? (
                        <p className="mt-2 text-[11px] text-muted-foreground">{formatVisitDateTime(notification.reviewedAt)}</p>
                      ) : null}
                    </div>
                    {notification.notificationRead ? (
                      <span className="shrink-0 text-xs font-bold text-muted-foreground">مقروء</span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleMarkRead(notification)}
                        disabled={Boolean(readingId)}
                        className="shrink-0 rounded-full px-3 font-extrabold"
                        aria-label={`تأكيد قراءة إشعار ${KIND_LABEL[notification.kind]}`}
                      >
                        {readingId === notification.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        تمت القراءة
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          ) : (
            <p className="py-3 text-center text-sm text-muted-foreground">لا توجد إشعارات غير مقروءة.</p>
          )}
        </section>
      ) : null}

      {showBanner && request ? (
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
                <span aria-hidden="true" className="text-muted-foreground">·</span>
                <span className="numeric font-bold text-muted-foreground">{formatDays(request.days)}</span>
              </p>
              <p className={cn("text-sm font-extrabold", isApproved ? "text-accent-strong" : "text-destructive")}>
                {isApproved ? (
                  <>تمت الموافقة <span className="numeric">+{credit}</span> زيارة</>
                ) : "تم الرفض"}
              </p>
              {!isApproved ? (
                <p className="rounded-lg border border-destructive/15 bg-destructive/5 px-3 py-2 text-sm leading-relaxed text-destructive">
                  <span className="font-extrabold">سبب الرفض: </span>
                  {request.rejectionReason || "لم يُذكر سبب الرفض من الإدارة."}
                </p>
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
              {dismissing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
              تمت القراءة
            </Button>
          </div>
        </section>
      ) : null}
    </>
  )
}
