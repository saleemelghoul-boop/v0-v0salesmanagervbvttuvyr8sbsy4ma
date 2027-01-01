"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import useSWR from "swr"
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Loader2,
  MessageCircle,
  RefreshCw,
  Target,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { copyToClipboard } from "@/lib/clipboard"
import { getLocalDateKey } from "@/lib/promoter-whatsapp-schedule"
import {
  buildPromoterReminderText,
  buildPromotersGroupReminderText,
  buildPromoterTargetWhatsAppUrl,
  clampDailyVisits,
  clampWorkingDays,
  DEFAULT_PROMOTER_TARGET_SETTINGS,
  downloadPromoterTargetsCsv,
  formatPromoterTargetRange,
  formatVisitTarget,
  getPromoterTargetPeriodMeta,
  getVisitUnit,
  getPromoterTargetSettings,
  getPromoterTargetValues,
  normalizePromoterTargetSettings,
  PROMOTER_TARGET_PERIODS,
  PROMOTER_TARGET_WEEKLY_MULTIPLIER,
  savePromoterTargetSettings,
  type PromoterTargetPeriod,
  type PromoterTargetRow,
  type PromoterTargetSettings,
} from "@/lib/promoter-targets"
import {
  countApprovedRequestVisits,
  ensurePromoterVisitStats,
  getPromoterKey,
  getPromoterLeaveRequests,
  getPromoterProfiles,
  getPromoterVisits,
  isVisitInPeriod,
  PROMOTER_APPROVED_DAY_VISIT_CREDIT,
  type PromoterLeaveRequest,
  type PromoterProfile,
  type PromoterVisit,
} from "@/lib/promoter-visits"
import { cn } from "@/lib/utils"

type SaveState = "idle" | "saving" | "saved" | "error"

interface TargetDraft {
  daily: string
  workingDays: string
}

interface PeriodResult {
  target: number
  rows: PromoterTargetRow[]
  reached: PromoterTargetRow[]
  short: PromoterTargetRow[]
}

const TARGET_PERIOD_ARIA: Record<PromoterTargetPeriod, string> = {
  daily: "اليوم",
  weekly: "هذا الأسبوع",
  monthly: "هذا الشهر",
}

function toDraft(settings: PromoterTargetSettings): TargetDraft {
  const values = getPromoterTargetValues(settings)
  return {
    daily: String(values.daily),
    workingDays: String(settings.workingDays),
  }
}

export function PromoterTargetsView() {
  const { data, error, isLoading, mutate } = useSWR(
    "promoter-targets-data",
    async () => {
      const [visits, profiles, savedSettings, requests] = await Promise.all([
        getPromoterVisits(),
        getPromoterProfiles(),
        getPromoterTargetSettings(),
        getPromoterLeaveRequests(),
      ])
      const stats = await ensurePromoterVisitStats(visits)
      return { stats, profiles, settings: savedSettings, requests }
    },
    {
      keepPreviousData: true,
      revalidateOnFocus: true,
      refreshInterval: 60000,
      dedupingInterval: 0,
    },
  )

  const [now, setNow] = useState(() => new Date())
  const [settings, setSettings] = useState<PromoterTargetSettings>(DEFAULT_PROMOTER_TARGET_SETTINGS)
  const [draft, setDraft] = useState<TargetDraft>(() => toDraft(DEFAULT_PROMOTER_TARGET_SETTINGS))
  const [saveState, setSaveState] = useState<SaveState>("idle")
  const [activePeriod, setActivePeriod] = useState<PromoterTargetPeriod>("daily")
  const [reminderOpen, setReminderOpen] = useState(false)
  const [reminderCopied, setReminderCopied] = useState(false)

  const hydratedRef = useRef(false)
  const settingsRef = useRef<PromoterTargetSettings>(DEFAULT_PROMOTER_TARGET_SETTINGS)
  const saveTimerRef = useRef<number | null>(null)
  const pendingRef = useRef<PromoterTargetSettings | null>(null)

  // Keep the measured date range (today / week / month) fresh so counts reset on their own
  // when the day, week or month rolls over without reloading the page.
  useEffect(() => {
    const tick = () => setNow(new Date())
    const interval = window.setInterval(tick, 60000)
    const handleVisibility = () => {
      if (document.visibilityState === "visible") tick()
    }
    document.addEventListener("visibilitychange", handleVisibility)
    window.addEventListener("focus", tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", handleVisibility)
      window.removeEventListener("focus", tick)
    }
  }, [])

  useEffect(() => {
    if (!data || hydratedRef.current) return
    hydratedRef.current = true
    const normalized = normalizePromoterTargetSettings(data.settings)
    settingsRef.current = normalized
    setSettings(normalized)
    setDraft(toDraft(normalized))
  }, [data])

  const flushSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const next = pendingRef.current
    if (!next) return
    pendingRef.current = null
    setSaveState("saving")
    savePromoterTargetSettings(next)
      .then(() => setSaveState("saved"))
      .catch((saveError) => {
        console.error("[v0] Error saving promoter target settings:", saveError)
        setSaveState("error")
        toast.error("تعذر حفظ أهداف مندوبي الدعاية. حاول مرة أخرى.")
      })
  }, [])

  const queueSave = useCallback(
    (next: PromoterTargetSettings) => {
      pendingRef.current = next
      setSaveState("saving")
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = window.setTimeout(flushSave, 700)
    },
    [flushSave],
  )

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      const pending = pendingRef.current
      pendingRef.current = null
      if (pending) {
        void savePromoterTargetSettings(pending).catch((saveError) => {
          console.error("[v0] Error saving pending promoter target settings:", saveError)
        })
      }
    }
  }, [])

  useEffect(() => {
    if (!reminderCopied) return
    const timer = window.setTimeout(() => setReminderCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [reminderCopied])

  const commitSettings = (next: PromoterTargetSettings) => {
    settingsRef.current = next
    setSettings(next)
    queueSave(next)
  }

  const handleDailyChange = (raw: string) => {
    setDraft((previous) => ({ ...previous, daily: raw }))
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed)) return
    commitSettings({ ...settingsRef.current, dailyVisits: clampDailyVisits(parsed) })
  }

  const handleWorkingDaysChange = (raw: string) => {
    setDraft((previous) => ({ ...previous, workingDays: raw }))
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed)) return
    commitSettings({ ...settingsRef.current, workingDays: clampWorkingDays(parsed) })
  }

  const targetValues = useMemo(() => getPromoterTargetValues(settings), [settings])

  const promoters = useMemo(() => {
    const profiles = data?.profiles ?? []
    const stats = data?.stats ?? []
    const grouped = new Map<string, { profile: PromoterProfile | null; visits: PromoterVisit[] }>()

    for (const profile of profiles) {
      grouped.set(profile.key, { profile, visits: [] })
    }
    for (const visit of stats) {
      const key = getPromoterKey(visit)
      const entry = grouped.get(key)
      if (entry) entry.visits.push(visit)
      else grouped.set(key, { profile: null, visits: [visit] })
    }

    return Array.from(grouped.entries()).map(([key, entry]) => {
      const latest = entry.visits[0]
      return {
        key,
        name: entry.profile?.name ?? latest?.promoterName ?? "",
        phone: entry.profile?.phone ?? latest?.promoterPhone ?? "",
        visits: entry.visits,
      }
    })
  }, [data])

  const periodResults = useMemo(() => {
    const result = {} as Record<PromoterTargetPeriod, PeriodResult>
    const requests: PromoterLeaveRequest[] = data?.requests ?? []

    for (const { value: period } of PROMOTER_TARGET_PERIODS) {
      const target = targetValues[period]
      const rows: PromoterTargetRow[] = promoters.map((promoter) => {
        const visits = promoter.visits.filter((visit) => isVisitInPeriod(visit.visitedAt, period, now)).length
        // Approved requests only: 5 visits per approved day, pending or rejected add nothing.
        const credit = countApprovedRequestVisits(requests, promoter.key, period, now)
        const achieved = visits + credit
        return {
          key: promoter.key,
          name: promoter.name,
          phone: promoter.phone,
          achieved,
          target,
          reached: achieved >= target,
          credit,
        }
      })
      const reached = rows
        .filter((row) => row.reached)
        .sort((a, b) => b.achieved - a.achieved || a.name.localeCompare(b.name, "ar"))
      const short = rows
        .filter((row) => !row.reached)
        .sort(
          (a, b) =>
            a.achieved / Math.max(1, a.target) - b.achieved / Math.max(1, b.target) ||
            a.name.localeCompare(b.name, "ar"),
        )
      result[period] = { target, reached, short, rows: [...reached, ...short] }
    }

    return result
  }, [promoters, targetValues, now, data])

  const result = periodResults[activePeriod]
  const activeTabMeta = getPromoterTargetPeriodMeta(activePeriod)
  const activeRangeLabel = formatPromoterTargetRange(activePeriod, now)

  const groupReminderText = useMemo(
    () => (result.short.length === 0 ? "" : buildPromotersGroupReminderText(result.short, activePeriod, result.target)),
    [result, activePeriod],
  )

  const handleCopyReminder = async () => {
    if (!groupReminderText) return
    const success = await copyToClipboard(groupReminderText)
    if (success) {
      setReminderCopied(true)
      toast.success("تم نسخ نص التذكير")
    } else {
      toast.error("تعذر نسخ النص")
    }
  }

  const handleExportCsv = () => {
    const sections = PROMOTER_TARGET_PERIODS.map(({ value }) => ({
      period: value,
      rows: periodResults[value].rows,
    }))
    const totalRows = sections.reduce((sum, section) => sum + section.rows.length, 0)
    if (totalRows === 0) {
      toast.error("لا توجد بيانات للتصدير")
      return
    }
    downloadPromoterTargetsCsv(sections, `promoter-targets-${getLocalDateKey(now)}.csv`)
    toast.success("تم تصدير أهداف مندوبي الدعاية للتبويبات الثلاثة (CSV)")
  }

  const hasInitialError = Boolean(error) && !data

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="promoter-targets-title"
        className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Target className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="promoter-targets-title" className="text-lg font-extrabold text-foreground sm:text-xl">
                تارجت مندوبي الدعاية
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                أهداف زيارات مندوبي الدعاية فقط. يُحسب الأسبوعي تلقائياً (اليومي × {PROMOTER_TARGET_WEEKLY_MULTIPLIER})
                والشهري (اليومي × أيام العمل في الشهر)، والمنجز يُحتسب ضمن الفترة الحالية فقط.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            disabled={isLoading && !data}
            className="shrink-0 rounded-full border-accent/40 bg-accent-soft font-extrabold text-accent-strong hover:bg-accent/20 hover:text-accent-strong"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            تصدير CSV للتبويبات الثلاثة
          </Button>
        </div>

        <div className="border-b border-border bg-muted/20 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-foreground">إعدادات الهدف</h3>
            <SaveStatus saveState={saveState} />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border-2 border-border bg-card p-3.5 shadow-sm">
              <Label htmlFor="promoter-daily-visits" className="text-xs font-extrabold text-foreground">
                الزيارات اليومية
              </Label>
              <Input
                id="promoter-daily-visits"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                dir="ltr"
                value={draft.daily}
                onChange={(event) => handleDailyChange(event.target.value)}
                onBlur={() =>
                  setDraft((previous) => ({ ...previous, daily: String(settingsRef.current.dailyVisits) }))
                }
                className="mt-2 numeric text-center text-lg font-extrabold"
              />
              <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-muted-foreground">
                الافتراضي {DEFAULT_PROMOTER_TARGET_SETTINGS.dailyVisits} زيارات في اليوم.
              </p>
            </div>

            <div className="rounded-2xl border-2 border-border bg-card p-3.5 shadow-sm">
              <Label htmlFor="promoter-working-days" className="text-xs font-extrabold text-foreground">
                أيام العمل في الشهر
              </Label>
              <Input
                id="promoter-working-days"
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                dir="ltr"
                value={draft.workingDays}
                onChange={(event) => handleWorkingDaysChange(event.target.value)}
                onBlur={() =>
                  setDraft((previous) => ({ ...previous, workingDays: String(settingsRef.current.workingDays) }))
                }
                className="mt-2 numeric text-center text-lg font-extrabold"
              />
              <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-muted-foreground">
                الافتراضي {DEFAULT_PROMOTER_TARGET_SETTINGS.workingDays} يوم عمل.
              </p>
            </div>

            <div className="rounded-2xl border-2 border-border bg-muted/30 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-foreground">الهدف الأسبوعي</span>
                <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[10px] font-extrabold text-muted-foreground ring-1 ring-inset ring-border">
                  تلقائي
                </span>
              </div>
              <p
                className="mt-2 numeric text-center text-2xl font-extrabold leading-tight text-primary"
                aria-label={`الهدف الأسبوعي ${targetValues.weekly} زيارة`}
              >
                {targetValues.weekly}
              </p>
              <p className="mt-1.5 text-center text-[11px] font-medium leading-relaxed text-muted-foreground">
                اليومي × {PROMOTER_TARGET_WEEKLY_MULTIPLIER}: {targetValues.daily} × {PROMOTER_TARGET_WEEKLY_MULTIPLIER} ={" "}
                {targetValues.weekly}
              </p>
            </div>

            <div className="rounded-2xl border-2 border-border bg-muted/30 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-foreground">الهدف الشهري</span>
                <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[10px] font-extrabold text-muted-foreground ring-1 ring-inset ring-border">
                  تلقائي
                </span>
              </div>
              <p
                className="mt-2 numeric text-center text-2xl font-extrabold leading-tight text-primary"
                aria-label={`الهدف الشهري ${targetValues.monthly} زيارة`}
              >
                {targetValues.monthly}
              </p>
              <p className="mt-1.5 text-center text-[11px] font-medium leading-relaxed text-muted-foreground">
                اليومي × أيام العمل: {targetValues.daily} × {settings.workingDays} = {targetValues.monthly}
              </p>
            </div>
          </div>
        </div>

        {isLoading && !data ? (
          <ul aria-busy="true" aria-label="جاري تحميل أهداف مندوبي الدعاية">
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
            <h3 className="mt-3 text-base font-extrabold text-foreground">تعذر تحميل أهداف مندوبي الدعاية</h3>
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
              <Users className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-extrabold text-foreground">لا يوجد مندوبو دعاية بعد</h3>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
              ستظهر أهداف الزيارات تلقائياً هنا بمجرد تسجيل مندوبي الدعاية لزياراتهم من صفحتهم المستقلة.
            </p>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            <div className="rounded-2xl border-2 border-border bg-muted/20 p-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="group"
                  aria-label="فترة الهدف"
                  className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-muted p-1 sm:w-auto"
                >
                  {PROMOTER_TARGET_PERIODS.map((tab) => {
                    const isActive = activePeriod === tab.value
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActivePeriod(tab.value)}
                        className={cn(
                          "h-9 rounded-xl px-3 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5 sm:text-sm",
                          isActive ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-muted-foreground sm:text-sm">
                  <span>
                    المستهدف ({TARGET_PERIOD_ARIA[activePeriod]}):{" "}
                    <strong className="numeric text-foreground">{result.target}</strong>
                  </span>
                  <span>
                    وصل: <strong className="numeric text-accent-strong">{result.reached.length}</strong>
                  </span>
                  <span>
                    مقصّر: <strong className="numeric text-destructive">{result.short.length}</strong>
                  </span>
                </div>
              </div>

              <p className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 border-t border-border pt-2.5 text-[11px] font-semibold leading-relaxed text-muted-foreground sm:text-xs">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>النطاق المحتسب ({TARGET_PERIOD_ARIA[activePeriod]}):</span>
                <strong className="numeric font-extrabold text-foreground">{activeRangeLabel}</strong>
                <span>— يُحتسب المنجز ضمن هذه الفترة فقط ويتجدد تلقائياً.</span>
              </p>
            </div>

            <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
              <TargetGroup
                id={`promoter-target-reached-${activePeriod}`}
                title="وصل"
                description={`أكملوا ${activeTabMeta.targetLabel} (${formatVisitTarget(result.target)})`}
                icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                tone="reached"
                rows={result.reached}
                period={activePeriod}
                emptyText="لم يصل أي مندوب إلى هذا الهدف بعد."
              />
              <TargetGroup
                id={`promoter-target-short-${activePeriod}`}
                title="مقصّر"
                description={`لم يكملوا ${activeTabMeta.targetLabel} (${formatVisitTarget(result.target)})`}
                icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
                tone="short"
                rows={result.short}
                period={activePeriod}
                emptyText="لا يوجد مندوبون مقصّرون في هذه الفترة."
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setReminderCopied(false)
                      setReminderOpen(true)
                    }}
                    disabled={result.short.length === 0}
                    className="rounded-full border-accent/40 bg-accent-soft font-extrabold text-accent-strong hover:bg-accent/20 hover:text-accent-strong"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    توليد نص واتساب
                  </Button>
                }
              />
            </div>
          </div>
        )}
      </section>

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-start">نص تذكير واتساب — {activeTabMeta.targetLabel}</DialogTitle>
            <DialogDescription className="text-start">
              نص جاهز لمندوبي الدعاية المقصّرين ({TARGET_PERIOD_ARIA[activePeriod]}). انسخه أو افتح واتساب وأرسله يدوياً.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="promoter-target-reminder-text" className="text-xs font-semibold text-muted-foreground">
              النص الجاهز
            </Label>
            <Textarea
              id="promoter-target-reminder-text"
              readOnly
              value={groupReminderText}
              rows={10}
              className="min-h-44 resize-y bg-muted/40 leading-relaxed"
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={handleCopyReminder} className="flex-1 font-bold">
                {reminderCopied ? (
                  <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {reminderCopied ? "تم نسخ النص" : "نسخ النص"}
              </Button>
              <Button asChild className="flex-1 font-bold">
                <a
                  href={buildPromoterTargetWhatsAppUrl("", groupReminderText)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  فتح واتساب
                </a>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SaveStatus({ saveState }: { saveState: SaveState }) {
  if (saveState === "saving") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground ring-1 ring-inset ring-border"
        role="status"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        جاري الحفظ...
      </span>
    )
  }
  if (saveState === "error") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1.5 text-xs font-bold text-destructive ring-1 ring-inset ring-destructive/25"
        role="alert"
      >
        تعذر الحفظ
      </span>
    )
  }
  if (saveState === "saved") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-bold text-accent-strong ring-1 ring-inset ring-accent/25"
        role="status"
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        تم حفظ الأهداف
      </span>
    )
  }
  return null
}

interface TargetGroupProps {
  id: string
  title: string
  description: string
  icon: ReactNode
  tone: "reached" | "short"
  rows: PromoterTargetRow[]
  period: PromoterTargetPeriod
  emptyText: string
  action?: ReactNode
}

function TargetGroup({ id, title, description, icon, tone, rows, period, emptyText, action }: TargetGroupProps) {
  const isReached = tone === "reached"
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="overflow-hidden rounded-2xl border-2 border-border bg-card shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/25 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              isReached ? "bg-accent-soft text-accent-strong" : "bg-destructive/10 text-destructive",
            )}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h3 id={`${id}-title`} className="flex items-center gap-2 text-sm font-extrabold text-foreground">
              {title}
              <span
                className={cn(
                  "numeric rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                  isReached ? "bg-accent-soft text-accent-strong" : "bg-destructive/10 text-destructive",
                )}
              >
                {rows.length}
              </span>
            </h3>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-muted-foreground">{description}</p>
          </div>
        </div>
        {action}
      </header>

      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <PromoterTargetItem key={row.key} row={row} period={period} tone={tone} />
          ))}
        </ul>
      )}
    </section>
  )
}

function PromoterTargetItem({
  row,
  period,
  tone,
}: {
  row: PromoterTargetRow
  period: PromoterTargetPeriod
  tone: "reached" | "short"
}) {
  const isReached = tone === "reached"
  const percent = row.target > 0 ? Math.min(100, Math.round((row.achieved / row.target) * 100)) : 0
  const remaining = Math.max(0, row.target - row.achieved)
  const reminderText = buildPromoterReminderText(row, period)
  const whatsappUrl = buildPromoterTargetWhatsAppUrl(row.phone, reminderText)

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-sm font-extrabold text-primary">
          {row.name.trim().charAt(0) || "؟"}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-extrabold text-foreground">{row.name}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-extrabold ring-1 ring-inset",
                isReached
                  ? "bg-accent-soft text-accent-strong ring-accent/30"
                  : "bg-destructive/10 text-destructive ring-destructive/25",
              )}
            >
              {isReached ? "وصل" : "مقصّر"}
            </span>
          </div>
          {row.phone ? (
            <p dir="ltr" className="mt-0.5 text-start text-xs font-medium text-muted-foreground">
              {row.phone}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-muted-foreground">بدون رقم هاتف</p>
          )}
          {row.credit ? (
            <p className="mt-0.5 inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-extrabold text-accent-strong ring-1 ring-inset ring-accent/25">
              منها <span className="numeric mx-1">{row.credit}</span> زيارة من طلبات معتمدة (
              {PROMOTER_APPROVED_DAY_VISIT_CREDIT} لكل يوم)
            </p>
          ) : null}

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                isReached ? "bg-accent" : "bg-destructive/70",
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        <span
          className={cn(
            "flex h-12 min-w-16 shrink-0 flex-col items-center justify-center rounded-xl px-2 leading-none ring-1 ring-inset",
            isReached
              ? "bg-accent-soft text-accent-strong ring-accent/30"
              : "bg-destructive/10 text-destructive ring-destructive/25",
          )}
          aria-label={`المنجز ${row.achieved} من المستهدف ${row.target}`}
        >
          <span dir="ltr" className="numeric text-base font-extrabold">
            {row.achieved}/{row.target}
          </span>
          <span className="mt-0.5 text-[10px] font-semibold">زيارة</span>
        </span>
      </div>

      {!isReached && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-muted-foreground">
            متبقي <span className="numeric text-destructive">{remaining}</span> {getVisitUnit(remaining)} لإكمال الهدف
          </p>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="rounded-full border-accent/40 bg-accent-soft font-extrabold text-accent-strong hover:bg-accent/20 hover:text-accent-strong"
          >
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              تذكير واتساب
            </a>
          </Button>
        </div>
      )}
    </li>
  )
}
