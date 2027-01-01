"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import useSWR from "swr"
import {
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CirclePause,
  CirclePlay,
  Clock3,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { PromoterCodeDialog } from "@/components/admin/promoter-code-dialog"
import { PromoterDeleteDialog } from "@/components/admin/promoter-delete-dialog"
import { PromoterVisitAlertBadges } from "@/components/admin/promoter-visit-alert-badges"
import { PromoterVisitAlerts } from "@/components/admin/promoter-visit-alerts"
import { PromoterVisitReports } from "@/components/admin/promoter-visit-reports"
import { copyToClipboard } from "@/lib/clipboard"
import {
  buildVisitIntegrity,
  formatDistanceMeters,
  formatObservedDuration,
} from "@/lib/promoter-visit-integrity"
import { cn } from "@/lib/utils"
import {
  ensurePromoterVisitStats,
  formatVisitDateTime,
  getPromoterActivityLogs,
  getPromoterAlertDismissals,
  getPromoterKey,
  getPromoterLeaveRequests,
  getPromoterProfiles,
  getPromoterSettings,
  getPromoterVisits,
  getVisitMapUrl,
  isRequestCreditInPeriod,
  isVisitInPeriod,
  PROMOTER_APPROVED_DAY_VISIT_CREDIT,
  setPromoterPaused,
  setPromoterSuspended,
  type PromoterAlertDismissalResult,
  type PromoterLeaveRequest,
  type PromoterPeriod,
  type PromoterProfile,
  type PromoterTarget,
  type PromoterVisit,
} from "@/lib/promoter-visits"

const EMPTY_DISMISSED_ALERT_KEYS: ReadonlySet<string> = new Set()

const PERIOD_OPTIONS: { value: PromoterPeriod; label: string }[] = [
  { value: "daily", label: "يومي" },
  { value: "weekly", label: "أسبوعي" },
  { value: "monthly", label: "شهري" },
  { value: "yearly", label: "سنوي" },
]

const RANGE_LABELS: Record<PromoterPeriod, string> = {
  daily: "اليوم",
  weekly: "هذا الأسبوع",
  monthly: "هذا الشهر",
  yearly: "هذه السنة",
}

interface PromoterSummary {
  key: string
  name: string
  phone: string
  profile: PromoterProfile | null
  // Field visits recorded from the promoter page during the period.
  periodVisits: PromoterVisit[]
  // Approved leave / field assignment requests inside the period; each day counts as visits.
  periodApprovedRequests: PromoterLeaveRequest[]
  approvedCredit: number
  // Combined counter: field visits plus visits credited from approved requests.
  periodCount: number
  // Field visits whose reports were not deleted, used for the detail list only.
  detailVisits: PromoterVisit[]
  allVisits: PromoterVisit[]
}

export function PromoterVisitsStats() {
  const [period, setPeriod] = useState<PromoterPeriod>("monthly")
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [togglingPaused, setTogglingPaused] = useState(false)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [codeTarget, setCodeTarget] = useState<PromoterTarget | null>(null)
  const [codeResetMode, setCodeResetMode] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PromoterTarget | null>(null)
  const [deleteVisitCount, setDeleteVisitCount] = useState(0)
  const [pageUrl, setPageUrl] = useState("")
  const [linkCopied, setLinkCopied] = useState(false)

  useEffect(() => {
    setPageUrl(`${window.location.origin}/promoters`)
  }, [])

  useEffect(() => {
    if (!linkCopied) return
    const timer = window.setTimeout(() => setLinkCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [linkCopied])

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `رابط صفحة مندوبي الدعاية لتسجيل الزيارات:\n${pageUrl || "/promoters"}`,
  )}`

  const handleCopyPageLink = async () => {
    const url = pageUrl || `${window.location.origin}/promoters`
    const success = await copyToClipboard(url)
    if (success) {
      setLinkCopied(true)
      toast.success("تم نسخ الرابط")
    } else {
      toast.error("تعذر نسخ الرابط")
    }
  }

  const { data, error, isLoading, mutate } = useSWR(
    "promoter-admin-data",
    async () => {
      const [visits, profiles, settings, activityLogs, dismissedAlertKeys, requests] = await Promise.all([
        getPromoterVisits(),
        getPromoterProfiles(),
        getPromoterSettings(),
        getPromoterActivityLogs(),
        getPromoterAlertDismissals(),
        getPromoterLeaveRequests(),
      ])
      // Counted visits come from their own log so deleting a report never lowers them.
      const stats = await ensurePromoterVisitStats(visits)
      return { visits, stats, profiles, settings, activityLogs, dismissedAlertKeys, requests }
    },
    {
      keepPreviousData: true,
      revalidateOnFocus: true,
      refreshInterval: 30000,
      dedupingInterval: 0,
      revalidateIfStale: true,
    },
  )

  const visits = data?.visits ?? []
  const stats = data?.stats ?? []
  const profiles = data?.profiles ?? []
  const activityLogs = data?.activityLogs ?? []
  const dismissedAlertKeys = data?.dismissedAlertKeys ?? EMPTY_DISMISSED_ALERT_KEYS
  const requests = data?.requests ?? []
  const paused = data?.settings.paused ?? false

  const { promoters, totalVisits, activePromoters } = useMemo(() => {
    const grouped = new Map<
      string,
      { profile: PromoterProfile | null; visits: PromoterVisit[]; requests: PromoterLeaveRequest[] }
    >()

    for (const profile of profiles) {
      grouped.set(profile.key, { profile, visits: [], requests: [] })
    }
    for (const visit of stats) {
      const key = getPromoterKey(visit)
      const entry = grouped.get(key)
      if (entry) entry.visits.push(visit)
      else grouped.set(key, { profile: null, visits: [visit], requests: [] })
    }
    for (const request of requests) {
      const key = getPromoterKey({ promoterName: request.promoterName, promoterPhone: request.promoterPhone })
      const entry = grouped.get(key)
      if (entry) entry.requests.push(request)
      else grouped.set(key, { profile: null, visits: [], requests: [request] })
    }

    const now = new Date()
    const keptReportIds = new Set(visits.filter((visit) => !visit.reportHidden).map((visit) => visit.id))
    const summaries: PromoterSummary[] = Array.from(grouped.entries()).map(([key, entry]) => {
      const sorted = [...entry.visits].sort(
        (a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime(),
      )
      const latest = sorted[0]
      const periodVisits = sorted.filter((visit) => isVisitInPeriod(visit.visitedAt, period, now))
      // Approved requests only: pending or rejected ones add nothing to the counter.
      const periodApprovedRequests = entry.requests
        .filter((request) => isRequestCreditInPeriod(request, period, now))
        .sort(
          (a, b) =>
            new Date(b.reviewedAt ?? b.requestedAt).getTime() - new Date(a.reviewedAt ?? a.requestedAt).getTime(),
        )
      const approvedCredit = periodApprovedRequests.reduce(
        (sum, request) => sum + request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT,
        0,
      )
      return {
        key,
        name: entry.profile?.name ?? latest?.promoterName ?? periodApprovedRequests[0]?.promoterName ?? "",
        phone: entry.profile?.phone ?? latest?.promoterPhone ?? periodApprovedRequests[0]?.promoterPhone ?? "",
        profile: entry.profile,
        periodVisits,
        periodApprovedRequests,
        approvedCredit,
        periodCount: periodVisits.length + approvedCredit,
        detailVisits: periodVisits.filter((visit) => keptReportIds.has(visit.id)),
        allVisits: sorted,
      }
    })

    summaries.sort((a, b) => b.periodCount - a.periodCount || a.name.localeCompare(b.name, "ar"))

    const total = summaries.reduce((sum, promoter) => sum + promoter.periodCount, 0)
    const active = summaries.filter((promoter) => promoter.periodCount > 0).length

    return { promoters: summaries, totalVisits: total, activePromoters: active }
  }, [stats, visits, profiles, requests, period])

  const integrity = useMemo(
    () => buildVisitIntegrity(stats, activityLogs, dismissedAlertKeys),
    [stats, activityLogs, dismissedAlertKeys],
  )

  const periodVisits = useMemo(
    () => promoters.flatMap((promoter) => promoter.periodVisits),
    [promoters],
  )

  const selectedPromoter = selectedKey
    ? promoters.find((promoter) => promoter.key === selectedKey) ?? null
    : null

  const hasInitialError = Boolean(error) && !data

  const handleTogglePaused = async (nextPaused: boolean) => {
    if (togglingPaused) return
    setTogglingPaused(true)
    try {
      await setPromoterPaused(nextPaused)
      await mutate()
      toast.success(nextPaused ? "تم تعطيل استقبال الزيارات مؤقتاً" : "تم إعادة تفعيل استقبال الزيارات")
    } catch (toggleError) {
      toast.error(
        toggleError instanceof Error && toggleError.message
          ? toggleError.message
          : "تعذر تحديث إعدادات التسجيل. حاول مرة أخرى.",
      )
    } finally {
      setTogglingPaused(false)
    }
  }

  const handleToggleSuspended = async (promoter: PromoterSummary) => {
    if (busyKey) return
    const nextSuspended = !promoter.profile?.suspended
    setBusyKey(promoter.key)
    try {
      await setPromoterSuspended({ name: promoter.name, phone: promoter.phone }, nextSuspended)
      await mutate()
      toast.success(nextSuspended ? `تم إيقاف ${promoter.name} مؤقتاً` : `تم إعادة تفعيل ${promoter.name}`)
    } catch (toggleError) {
      toast.error(
        toggleError instanceof Error && toggleError.message
          ? toggleError.message
          : "تعذر تحديث حالة المندوب. حاول مرة أخرى.",
      )
    } finally {
      setBusyKey(null)
    }
  }

  const openCodeDialog = (promoter: PromoterSummary) => {
    setCodeResetMode(Boolean(promoter.profile?.hasAccessCode))
    setCodeTarget({ key: promoter.key, name: promoter.name, phone: promoter.phone })
  }

  const openDeleteDialog = (promoter: PromoterSummary) => {
    setDeleteVisitCount(promoter.allVisits.length)
    setDeleteTarget({ key: promoter.key, name: promoter.name, phone: promoter.phone })
  }

  const handlePromoterDeleted = async () => {
    if (deleteTarget) {
      if (selectedKey === deleteTarget.key) setSelectedKey(null)
      toast.success(`تم حذف ${deleteTarget.name} وجميع زياراته`)
    }
    await mutate()
  }

  const handleReportsDeleted = useCallback(
    async (deletedIds: string[]) => {
      const removed = new Set(deletedIds)
      await mutate(
        (current) =>
          current
            ? { ...current, visits: current.visits.filter((visit) => !removed.has(visit.id)) }
            : current,
        { revalidate: false },
      )
      await mutate()
    },
    [mutate],
  )

  const handleActivityAlertsDeleted = useCallback(
    async (result: PromoterAlertDismissalResult) => {
      const removedActivityIds = new Set(result.deletedActivityIds)
      // Drop deleted activity rows and hide dismissed alerts in the cached view right away,
      // then revalidate so the change stays visible after refresh without waiting for polling.
      await mutate(
        (current) =>
          current
            ? {
                ...current,
                activityLogs: current.activityLogs.filter(
                  (activity) => !removedActivityIds.has(activity.id),
                ),
                dismissedAlertKeys: new Set([
                  ...(current.dismissedAlertKeys ?? []),
                  ...result.dismissedKeys,
                ]),
              }
            : current,
        { revalidate: false },
      )
      await mutate()
    },
    [mutate],
  )

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="promoter-stats-title"
        className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Megaphone className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="promoter-stats-title" className="text-lg font-extrabold text-foreground sm:text-xl">
                إحصاءات مندوبي الدعاية
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                عدد الزيارات المحتسبة لكل مندوب خلال الفترة المحددة: الزيارات الميدانية المسجلة إضافة إلى الزيارات
                المعتمدة من الطلبات الموافق عليها. اضغط على اسم المندوب لعرض زياراته الميدانية بالوقت والموقع
                والملاحظات.
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="تصفية الفترة الزمنية"
            className="grid w-full shrink-0 grid-cols-4 gap-1 rounded-2xl bg-muted p-1 lg:w-auto"
          >
            {PERIOD_OPTIONS.map((option) => {
              const isActive = period === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setPeriod(option.value)}
                  className={cn(
                    "h-9 rounded-xl px-2 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:text-sm",
                    isActive
                      ? "bg-card text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/20 px-4 py-3.5 sm:px-6">
          <Label
            htmlFor="promoter-recording-paused"
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5"
          >
            <span
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                paused ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
              )}
            >
              <CirclePause className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-foreground">تعطيل التسجيل مؤقتاً</span>
              <span className="mt-0.5 block text-xs font-medium leading-relaxed text-muted-foreground">
                {paused
                  ? "استقبال الزيارات متوقف حالياً لجميع المندوبين، ولا تُحذف أي بيانات."
                  : "عند التفعيل يتوقف استقبال الزيارات من جميع المندوبين مؤقتاً دون حذف أي بيانات."}
              </span>
            </span>
          </Label>
          <Switch
            id="promoter-recording-paused"
            checked={paused}
            onCheckedChange={handleTogglePaused}
            disabled={togglingPaused || (isLoading && !data)}
            aria-describedby="promoter-paused-hint"
          />
          <span id="promoter-paused-hint" className="sr-only">
            {paused ? "التسجيل معطل مؤقتاً" : "التسجيل مفعل"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-muted/30 px-4 py-3 text-sm sm:px-6">
          <p className="text-muted-foreground">
            <span className="font-extrabold text-foreground">{totalVisits}</span> زيارة محتسبة في{" "}
            <span className="font-bold text-foreground">{RANGE_LABELS[period]}</span>
          </p>
          <p className="text-muted-foreground">
            <span className="font-extrabold text-foreground">{activePromoters}</span> مندوب نشط من أصل{" "}
            <span className="font-bold text-foreground">{promoters.length}</span>
          </p>
        </div>

        {isLoading && !data ? (
          <ul className="divide-y divide-border" aria-busy="true" aria-label="جاري تحميل إحصاءات المندوبين">
            {[0, 1, 2].map((row) => (
              <li key={row} className="flex items-center gap-3 px-4 py-4 sm:px-6">
                <span className="h-11 w-11 shrink-0 animate-pulse rounded-2xl bg-muted" />
                <div className="flex-1 space-y-2">
                  <span className="block h-4 w-32 animate-pulse rounded-full bg-muted" />
                  <span className="block h-3 w-24 animate-pulse rounded-full bg-muted/70" />
                </div>
                <span className="h-11 w-14 animate-pulse rounded-xl bg-muted" />
              </li>
            ))}
          </ul>
        ) : hasInitialError ? (
          <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3 text-base font-extrabold text-foreground">تعذر تحميل الإحصاءات</h3>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {error instanceof Error ? error.message : "حدث خطأ أثناء جلب بيانات الزيارات."}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => mutate()}
              disabled={isLoading}
              className="mt-4 rounded-full font-bold"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              إعادة المحاولة
            </Button>
          </div>
        ) : promoters.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong">
              <Megaphone className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-extrabold text-foreground">لا توجد زيارات مسجلة بعد</h3>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              عندما يسجل مندوبو الدعاية زياراتهم من صفحتهم المستقلة، ستظهر الإحصاءات وتفاصيل الزيارات هنا.
            </p>
            <a
              href="/promoters"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-full border-2 border-accent/40 bg-accent-soft px-4 text-sm font-extrabold text-accent-strong transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              فتح صفحة مندوبي الدعاية
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {promoters.map((promoter, index) => {
              const isOpen = selectedKey === promoter.key
              const panelId = `promoter-visits-panel-${index}`
              const periodCount = promoter.periodCount

              return (
                <li key={promoter.key}>
                  <button
                    type="button"
                    onClick={() => setSelectedKey(isOpen ? null : promoter.key)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className={cn(
                      "group flex w-full items-center gap-3 px-4 py-4 text-start transition-colors hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6",
                      isOpen && "bg-accent-soft/35",
                    )}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-base font-extrabold text-primary">
                      {promoter.name.trim().charAt(0) || "؟"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold text-foreground decoration-accent/60 underline-offset-4 group-hover:underline sm:text-base">
                        {promoter.name}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        {promoter.phone ? (
                          <span dir="ltr" className="font-medium">
                            {promoter.phone}
                          </span>
                        ) : (
                          <span>بدون رقم هاتف</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{RANGE_LABELS[period]}</span>
                        {promoter.profile?.suspended && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-extrabold text-destructive">
                            <CirclePause className="h-3 w-3" aria-hidden="true" />
                            موقوف مؤقتاً
                          </span>
                        )}
                        {promoter.profile?.hasAccessCode && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-extrabold text-primary">
                            <KeyRound className="h-3 w-3" aria-hidden="true" />
                            رمز دخول
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span
                        className={cn(
                          "flex h-11 min-w-14 flex-col items-center justify-center rounded-xl px-2 text-center leading-none",
                          periodCount > 0
                            ? "bg-accent-soft text-accent-strong"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <span className="text-lg font-extrabold">{periodCount}</span>
                        <span className="mt-0.5 text-[10px] font-semibold">زيارة</span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 text-muted-foreground transition-transform duration-200",
                          isOpen && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {isOpen && selectedPromoter?.key === promoter.key && (
                    <div id={panelId} className="border-t border-border bg-muted/25 px-4 py-4 sm:px-6">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-foreground">
                          زيارات {promoter.name} — {RANGE_LABELS[period]}
                        </h3>
                        <span className="text-xs font-semibold text-muted-foreground">
                          {periodCount} زيارة محتسبة
                        </span>
                      </div>

                      <div className="mb-4 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent-strong ring-1 ring-inset ring-accent/30">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          زيارات ميدانية: <span className="numeric">{promoter.periodVisits.length}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-extrabold text-primary ring-1 ring-inset ring-primary/15">
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                          معتمدة من الطلبات: <span className="numeric">{promoter.approvedCredit}</span>
                        </span>
                      </div>

                      <fieldset className="mb-4 rounded-2xl border border-border bg-card p-3">
                        <legend className="px-1 text-xs font-extrabold text-muted-foreground">تحكم الإدارة</legend>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openCodeDialog(promoter)}
                            className="rounded-full font-bold"
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            {promoter.profile?.hasAccessCode ? "إعادة ضبط رمز الدخول" : "تعيين رمز الدخول"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleSuspended(promoter)}
                            disabled={busyKey === promoter.key}
                            className="rounded-full font-bold"
                          >
                            {busyKey === promoter.key ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : promoter.profile?.suspended ? (
                              <CirclePlay className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <CirclePause className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {promoter.profile?.suspended ? "إعادة التفعيل" : "إيقاف مؤقت"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openDeleteDialog(promoter)}
                            className="rounded-full border-destructive/40 font-bold text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            حذف المندوب
                          </Button>
                        </div>
                      </fieldset>

                      {periodCount === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
                          لا توجد زيارات لهذا المندوب خلال الفترة المحددة.
                        </p>
                      ) : selectedPromoter.periodVisits.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-sm leading-relaxed text-muted-foreground">
                          لا توجد زيارات ميدانية مسجلة خلال الفترة المحددة؛ العدد المحتسب يأتي من الطلبات الموافق عليها.
                        </p>
                      ) : selectedPromoter.detailVisits.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-sm leading-relaxed text-muted-foreground">
                          تم حذف تفاصيل التقارير، وعدد الزيارات محفوظ في الإحصاءات.
                        </p>
                      ) : (
                        <>
                          <h4 className="mb-2 text-xs font-extrabold text-muted-foreground">
                            الزيارات الميدانية ({selectedPromoter.periodVisits.length})
                          </h4>
                          <ol className="space-y-3">
                          {selectedPromoter.detailVisits.map((visit) => (
                            <li key={visit.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <p className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                                  <Clock3 className="h-4 w-4 text-accent-strong" aria-hidden="true" />
                                  <span>{formatVisitDateTime(visit.visitedAt)}</span>
                                </p>
                                <a
                                  href={getVisitMapUrl(visit)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent-strong transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                                >
                                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                                  الموقع على الخريطة
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              </div>

                              <p className="mt-2 flex items-start gap-1.5 text-sm">
                                <Building2
                                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span className="min-w-0 break-words font-bold text-foreground">
                                  {visit.centerName || (
                                    <span className="font-normal text-muted-foreground">المركز غير محدد</span>
                                  )}
                                </span>
                              </p>

                              <p className="mt-1">
                                <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">
                                  {visit.latitude.toFixed(5)}, {visit.longitude.toFixed(5)}
                                </span>
                              </p>

                              {(() => {
                                const visitIntegrity = integrity.get(visit.id)
                                if (!visitIntegrity) return null
                                const hasMetrics =
                                  visitIntegrity.observedDurationMs !== null ||
                                  visitIntegrity.distanceFromCenterMeters !== null
                                if (!hasMetrics && visitIntegrity.alerts.length === 0) return null
                                return (
                                  <div className="mt-3 space-y-2 rounded-xl border border-border bg-muted/35 px-3 py-2.5">
                                    <PromoterVisitAlertBadges alerts={visitIntegrity.alerts} />
                                    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                      {visitIntegrity.observedDurationMs !== null && (
                                        <div className="flex items-center gap-1">
                                          <dt className="font-bold">المدة المرصودة:</dt>
                                          <dd className="numeric font-extrabold text-foreground">
                                            {formatObservedDuration(visitIntegrity.observedDurationMs)}
                                          </dd>
                                        </div>
                                      )}
                                      {visitIntegrity.distanceFromCenterMeters !== null && (
                                        <div className="flex items-center gap-1">
                                          <dt className="font-bold">المسافة عن المركز المجدول:</dt>
                                          <dd className="numeric font-extrabold text-foreground">
                                            {formatDistanceMeters(visitIntegrity.distanceFromCenterMeters)}
                                          </dd>
                                        </div>
                                      )}
                                    </dl>
                                  </div>
                                )
                              })()}

                              <div className="mt-3 flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-sm leading-relaxed">
                                <MessageSquareText
                                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <p className="min-w-0 break-words text-foreground/85">
                                  {visit.note ? (
                                    <>
                                      <span className="font-bold text-foreground">ملاحظات: </span>
                                      <span className="whitespace-pre-line">{visit.note}</span>
                                    </>
                                  ) : (
                                    <span className="text-muted-foreground">لا توجد ملاحظات</span>
                                  )}
                                </p>
                              </div>
                            </li>
                          ))}
                          </ol>
                        </>
                      )}

                      {selectedPromoter.periodApprovedRequests.length > 0 && (
                        <div className="mt-4 rounded-2xl border border-border bg-card p-3">
                          <h4 className="text-xs font-extrabold text-muted-foreground">
                            الطلبات الموافق عليها المحتسبة في العداد
                          </h4>
                          <ul className="mt-2 space-y-2">
                            {selectedPromoter.periodApprovedRequests.map((request) => {
                              const KindIcon = request.kind === "assignment" ? Briefcase : CalendarDays
                              return (
                                <li
                                  key={request.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-2.5 py-2 text-xs"
                                >
                                  <span className="flex min-w-0 items-center gap-1.5 font-bold text-foreground">
                                    <KindIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                    <span className="truncate">
                                      {request.kind === "assignment" ? "تكليف ميداني / مؤتمر" : "إجازة"} ·{" "}
                                      <span className="numeric">{request.days}</span> يوم
                                    </span>
                                  </span>
                                  <span className="numeric shrink-0 font-extrabold text-accent-strong">
                                    +{request.days * PROMOTER_APPROVED_DAY_VISIT_CREDIT} زيارة
                                  </span>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {!hasInitialError && (
          <div className="flex flex-col gap-3 border-t border-border bg-muted/20 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
            <div className="min-w-0 space-y-1.5">
              <p className="text-xs leading-relaxed">شارك رابط الصفحة مع مندوبي الدعاية لتسجيل زياراتهم.</p>
              <p
                dir="ltr"
                className="rounded-lg bg-card/80 px-2.5 py-1.5 text-start font-mono text-[11px] font-semibold leading-relaxed break-all text-foreground/80 ring-1 ring-border"
              >
                {pageUrl || "/promoters"}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:shrink-0 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyPageLink}
                className="h-auto min-h-10 w-full whitespace-normal px-4 py-2 text-sm font-extrabold"
              >
                {linkCopied ? (
                  <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                {linkCopied ? "تم نسخ الرابط" : "نسخ الرابط"}
              </Button>
              <Button asChild className="h-auto min-h-10 w-full whitespace-normal px-4 py-2 text-sm font-extrabold">
                <a href={whatsappShareHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  مشاركة واتساب
                </a>
              </Button>
            </div>
          </div>
        )}
      </section>

      <PromoterVisitAlerts
        visits={periodVisits}
        integrity={integrity}
        onDeleted={handleActivityAlertsDeleted}
      />

      <PromoterVisitReports
        visits={visits}
        profiles={profiles}
        activityLogs={activityLogs}
        dismissedAlertKeys={dismissedAlertKeys}
        onChanged={handleReportsDeleted}
      />

      <PromoterCodeDialog
        promoter={codeTarget}
        resetMode={codeResetMode}
        open={Boolean(codeTarget)}
        onOpenChange={(open) => {
          if (!open) setCodeTarget(null)
        }}
        onSaved={() => mutate()}
      />

      <PromoterDeleteDialog
        promoter={deleteTarget}
        visitCount={deleteVisitCount}
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onDeleted={handlePromoterDeleted}
      />
    </div>
  )
}
