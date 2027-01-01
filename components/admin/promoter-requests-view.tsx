"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import {
  AlertCircle,
  Archive,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Loader2,
  RefreshCw,
  X,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { formatVisitDateTime } from "@/lib/promoter-visits"
import {
  archivePromoterLeaveRequest,
  getPromoterKey,
  getPromoterLeaveRequests,
  getPromoterProfiles,
  PROMOTER_APPROVED_DAY_VISIT_CREDIT,
  reviewPromoterLeaveRequest,
  type PromoterLeaveRequest,
  type PromoterProfile,
  type PromoterRequestKind,
  type PromoterRequestStatus,
} from "@/lib/promoter-visits"
import { cn } from "@/lib/utils"

type StatusFilter = "pending" | "approved" | "rejected" | "all"

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "قيد الاعتماد" },
  { value: "approved", label: "الموافق عليها" },
  { value: "rejected", label: "المرفوضة" },
  { value: "all", label: "الكل" },
]

const KIND_META: Record<PromoterRequestKind, { label: string; icon: typeof CalendarDays }> = {
  leave: { label: "إجازة", icon: CalendarDays },
  assignment: { label: "تكليف ميداني / مؤتمر", icon: Briefcase },
}

const STATUS_META: Record<PromoterRequestStatus, { label: string; className: string }> = {
  pending: { label: "قيد الاعتماد", className: "bg-brand-orange-soft text-brand-orange-strong ring-brand-orange/25" },
  approved: { label: "موافق عليه", className: "bg-accent-soft text-accent-strong ring-accent/30" },
  rejected: { label: "مرفوض", className: "bg-destructive/10 text-destructive ring-destructive/25" },
}

function formatDays(days: number): string {
  if (days === 1) return "يوم واحد"
  if (days === 2) return "يومان"
  if (days <= 10) return `${days} أيام`
  return `${days} يوماً`
}

interface PromoterGroup {
  key: string
  name: string
  phone: string
  requests: PromoterLeaveRequest[]
  pendingCount: number
  approvedCredit: number
}

export function PromoterRequestsView() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    "promoter-requests-data",
    async () => {
      const [requests, profiles] = await Promise.all([getPromoterLeaveRequests(), getPromoterProfiles()])
      return { requests, profiles }
    },
    { keepPreviousData: true, revalidateOnFocus: true, refreshInterval: 60000, dedupingInterval: 0 },
  )

  const [filter, setFilter] = useState<StatusFilter>("pending")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<PromoterLeaveRequest | null>(null)
  const [archiving, setArchiving] = useState(false)
  const [rejectTarget, setRejectTarget] = useState<PromoterLeaveRequest | null>(null)
  const [rejectionReason, setRejectionReason] = useState("")
  const [rejecting, setRejecting] = useState(false)

  const pendingTotal = useMemo(
    () => (data?.requests ?? []).filter((request) => request.status === "pending").length,
    [data],
  )

  const groups = useMemo<PromoterGroup[]>(() => {
    const requests = (data?.requests ?? []).filter((request) => filter === "all" || request.status === filter)
    const profilesByKey = new Map<string, PromoterProfile>((data?.profiles ?? []).map((profile) => [profile.key, profile]))
    const byKey = new Map<string, PromoterGroup>()

    for (const request of requests) {
      const key = getPromoterKey({ promoterName: request.promoterName, promoterPhone: request.promoterPhone })
      const profile = profilesByKey.get(key)
      const entry =
        byKey.get(key) ??
        ({
          key,
          name: profile?.name ?? request.promoterName,
          phone: profile?.phone ?? request.promoterPhone,
          requests: [],
          pendingCount: 0,
          approvedCredit: 0,
        } satisfies PromoterGroup)
      entry.requests.push(request)
      if (request.status === "pending") entry.pendingCount += 1
      if (request.status === "approved") entry.approvedCredit += request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT
      byKey.set(key, entry)
    }

    return Array.from(byKey.values())
      .map((group) => ({
        ...group,
        requests: [...group.requests].sort(
          (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime(),
        ),
      }))
      .sort((a, b) => b.pendingCount - a.pendingCount || a.name.localeCompare(b.name, "ar"))
  }, [data, filter])

  const handleReview = async (
    request: PromoterLeaveRequest,
    status: "approved" | "rejected",
    decisionReason = "",
  ): Promise<boolean> => {
    if (busyId) return false
    setBusyId(request.id)
    try {
      await reviewPromoterLeaveRequest(request.id, status, decisionReason)
      await mutate()
      if (status === "approved") {
        toast.success("تم اعتماد الطلب", {
          description: `أُضيفت ${request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT} زيارات إلى تارجت ${request.promoterName}`,
        })
      } else {
        toast.success("تم رفض الطلب", {
          description: `سبب الرفض: ${decisionReason.trim()}`,
        })
      }
      return true
    } catch (reviewError) {
      console.error("[v0] Error reviewing promoter request:", reviewError)
      toast.error(reviewError instanceof Error ? reviewError.message : "تعذر تحديث حالة الطلب. حاول مرة أخرى.")
      return false
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = async () => {
    if (!rejectTarget || rejecting) return
    const cleanedReason = rejectionReason.trim()
    if (cleanedReason.length < 2) {
      toast.error("اكتب سبب الرفض قبل تأكيد القرار.")
      return
    }

    setRejecting(true)
    const saved = await handleReview(rejectTarget, "rejected", cleanedReason)
    setRejecting(false)
    if (saved) {
      setRejectTarget(null)
      setRejectionReason("")
    }
  }

  const handleArchive = async () => {
    if (!archiveTarget || archiving) return
    setArchiving(true)
    try {
      await archivePromoterLeaveRequest(archiveTarget.id)
      await mutate()
      toast.success("تمت أرشفة الطلب", {
        description: "لن يظهر الطلب في القائمة ولن تُحتسب زياراته في التارجت والإحصاءات.",
      })
      setArchiveTarget(null)
    } catch (archiveError) {
      console.error("[v0] Error archiving promoter request:", archiveError)
      toast.error(archiveError instanceof Error ? archiveError.message : "تعذر أرشفة الطلب. حاول مرة أخرى.")
    } finally {
      setArchiving(false)
    }
  }

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="promoter-requests-title"
        className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <ClipboardList className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="promoter-requests-title" className="text-lg font-extrabold text-foreground sm:text-xl">
                اعتماد طلبات مندوبي الدعاية
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                طلبات الإجازة والتكليف الميداني أو المؤتمر تُحفظ بحالة «قيد الاعتماد» دون احتساب تلقائي. الموافقة على طلب
                تحتسب {PROMOTER_APPROVED_DAY_VISIT_CREDIT} زيارات لكل يوم معتمد في تارجت المندوب، والرفض يحتسب 0.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void mutate()}
            disabled={isValidating}
            className="shrink-0 rounded-full font-bold"
          >
            <RefreshCw className={cn("h-4 w-4", isValidating && "animate-spin")} aria-hidden="true" />
            تحديث
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/25 px-4 py-3 sm:px-6">
          <div role="tablist" aria-label="تصفية الطلبات حسب الحالة" className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((item) => {
              const isActive = filter === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilter(item.value)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                    isActive
                      ? "border-accent bg-accent-soft text-accent-strong"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                  {item.value === "pending" && pendingTotal > 0 && (
                    <span className="numeric ms-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-brand-orange px-1.5 py-0.5 text-[10px] font-extrabold text-brand-orange-foreground">
                      {pendingTotal}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {isLoading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-10 text-sm font-semibold text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          جاري تحميل الطلبات...
        </div>
      ) : error && !data ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-4 text-sm font-semibold text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          تعذر تحميل طلبات مندوبي الدعاية. حاول مرة أخرى.
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          لا توجد طلبات مطابقة.
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section
              key={group.key}
              aria-labelledby={`promoter-request-group-${group.key}`}
              className="overflow-hidden rounded-2xl border-2 border-border bg-card shadow-sm"
            >
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/25 px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-sm font-extrabold text-primary">
                    {group.name.trim().charAt(0) || "؟"}
                  </span>
                  <div className="min-w-0">
                    <h3
                      id={`promoter-request-group-${group.key}`}
                      className="truncate text-sm font-extrabold text-foreground"
                    >
                      {group.name}
                    </h3>
                    {group.phone ? (
                      <p dir="ltr" className="mt-0.5 text-start text-xs font-medium text-muted-foreground">
                        {group.phone}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {group.pendingCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-orange-soft px-2.5 py-1 text-[11px] font-extrabold text-brand-orange-strong ring-1 ring-inset ring-brand-orange/25">
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {group.pendingCount} قيد الاعتماد
                    </span>
                  )}
                  {group.approvedCredit > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-extrabold text-accent-strong ring-1 ring-inset ring-accent/30">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="numeric">{group.approvedCredit}</span> زيارة معتمدة
                    </span>
                  )}
                </div>
              </header>

              <ul className="divide-y divide-border">
                {group.requests.map((request) => {
                  const kind = KIND_META[request.kind]
                  const KindIcon = kind.icon
                  const status = STATUS_META[request.status]
                  const isBusy = busyId === request.id
                  const credit = request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT

                  return (
                    <li key={request.id} className="px-4 py-4 sm:px-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-extrabold text-secondary-foreground ring-1 ring-inset ring-border">
                              <KindIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              {kind.label}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-1 text-[11px] font-extrabold ring-1 ring-inset",
                                status.className,
                              )}
                            >
                              {status.label}
                            </span>
                            <span className="numeric text-xs font-bold text-muted-foreground">
                              {formatDays(request.days)}
                            </span>
                          </div>
                          {request.reason ? (
                            <p className="text-sm leading-relaxed text-foreground">
                              <span className="font-bold">سبب الطلب: </span>{request.reason}
                            </p>
                          ) : (
                            <p className="text-sm italic text-muted-foreground">بدون سبب مذكور</p>
                          )}
                          {request.status === "rejected" && request.rejectionReason ? (
                            <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm leading-relaxed text-destructive">
                              <span className="font-extrabold">سبب الرفض: </span>{request.rejectionReason}
                            </p>
                          ) : null}
                          <p className="text-xs text-muted-foreground">
                            أُرسل: {formatVisitDateTime(request.requestedAt)}
                            {request.reviewedAt ? ` · تمت المراجعة: ${formatVisitDateTime(request.reviewedAt)}` : ""}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {request.status === "pending" ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void handleReview(request, "approved")}
                                disabled={Boolean(busyId)}
                                className="rounded-full bg-accent font-extrabold text-accent-foreground hover:bg-accent/90"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                موافقة
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setRejectTarget(request)
                                  setRejectionReason("")
                                }}
                                disabled={Boolean(busyId)}
                                className="rounded-full border-destructive/40 font-extrabold text-destructive hover:bg-destructive/10"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                رفض
                              </Button>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                              {request.status === "approved" ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4 text-accent-strong" aria-hidden="true" />
                                  <span className="numeric">+{credit}</span> زيارة في التارجت
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                                  <span className="numeric">0</span> زيارة في التارجت
                                </>
                              )}
                            </span>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setArchiveTarget(request)}
                            disabled={Boolean(busyId) || archiving}
                            aria-label={`أرشفة طلب ${request.promoterName}`}
                            title="أرشفة الطلب"
                            className="rounded-full border-border font-extrabold text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            أرشفة
                          </Button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <AlertDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && !rejecting) {
            setRejectTarget(null)
            setRejectionReason("")
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle className="font-extrabold">تأكيد رفض الطلب</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              اكتب سبب الرفض ليظهر للمندوب في إشعاره الداخلي وبانر القرار.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="promoter-rejection-reason" className="font-bold">
              سبب الرفض <span className="text-destructive">(مطلوب)</span>
            </Label>
            <Textarea
              id="promoter-rejection-reason"
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="اكتب سبباً واضحاً ومختصراً للرفض"
              maxLength={500}
              rows={4}
              aria-required="true"
              aria-invalid={Boolean(rejectionReason.trim()) && rejectionReason.trim().length < 2}
              disabled={rejecting}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">حتى 500 حرفاً.</p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={rejecting} className="font-bold">
              إلغاء
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleReject()}
              disabled={rejecting || Boolean(busyId) || rejectionReason.trim().length < 2}
              className="font-extrabold"
            >
              {rejecting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />}
              {rejecting ? "جارٍ حفظ الرفض..." : "تأكيد الرفض"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open && !archiving) setArchiveTarget(null)
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle className="font-extrabold">أرشفة الطلب؟</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              سيُخفى طلب {archiveTarget?.promoterName ?? "المندوب"} من القائمة، ولن تُحتسب أي زيارات منه في التارجت أو
              الإحصاءات.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archiving} className="font-bold">
              إلغاء
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleArchive()}
              disabled={archiving}
              className="font-extrabold"
            >
              {archiving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Archive className="h-4 w-4" aria-hidden="true" />
              )}
              {archiving ? "جاري الأرشفة..." : "أرشفة الطلب"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
