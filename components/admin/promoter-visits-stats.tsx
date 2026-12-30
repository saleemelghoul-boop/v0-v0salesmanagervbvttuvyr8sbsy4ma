"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import {
  ChevronDown,
  Clock3,
  ExternalLink,
  Loader2,
  MapPin,
  Megaphone,
  MessageSquareText,
  RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  formatVisitDateTime,
  getPromoterKey,
  getPromoterVisits,
  getVisitMapUrl,
  isVisitInPeriod,
  type PromoterPeriod,
  type PromoterVisit,
} from "@/lib/promoter-visits"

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
  periodVisits: PromoterVisit[]
  allVisits: PromoterVisit[]
}

export function PromoterVisitsStats() {
  const [period, setPeriod] = useState<PromoterPeriod>("monthly")
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const { data, error, isLoading, mutate } = useSWR("promoter-visits", () => getPromoterVisits(), {
    keepPreviousData: true,
    revalidateOnFocus: true,
    refreshInterval: 30000,
  })

  const visits = data ?? []

  const { promoters, totalVisits, activePromoters } = useMemo(() => {
    const now = new Date()
    const groups = new Map<string, PromoterVisit[]>()

    for (const visit of visits) {
      const key = getPromoterKey(visit)
      const group = groups.get(key)
      if (group) group.push(visit)
      else groups.set(key, [visit])
    }

    const summaries: PromoterSummary[] = Array.from(groups.entries()).map(([key, group]) => {
      const sorted = [...group].sort(
        (a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime(),
      )
      const latest = sorted[0]
      const periodVisits = sorted.filter((visit) => isVisitInPeriod(visit.visitedAt, period, now))
      return {
        key,
        name: latest.promoterName,
        phone: latest.promoterPhone,
        periodVisits,
        allVisits: sorted,
      }
    })

    summaries.sort(
      (a, b) => b.periodVisits.length - a.periodVisits.length || a.name.localeCompare(b.name, "ar"),
    )

    const total = summaries.reduce((sum, promoter) => sum + promoter.periodVisits.length, 0)
    const active = summaries.filter((promoter) => promoter.periodVisits.length > 0).length

    return { promoters: summaries, totalVisits: total, activePromoters: active }
  }, [visits, period])

  const selectedPromoter = selectedKey
    ? promoters.find((promoter) => promoter.key === selectedKey) ?? null
    : null

  const hasInitialError = Boolean(error) && !data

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
                عدد زيارات كل مندوب خلال الفترة المحددة. اضغط على اسم المندوب لعرض قائمة زياراته بالوقت والموقع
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

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-muted/30 px-4 py-3 text-sm sm:px-6">
          <p className="text-muted-foreground">
            <span className="font-extrabold text-foreground">{totalVisits}</span> زيارة في{" "}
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
              const periodCount = promoter.periodVisits.length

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
                        <span className="text-xs font-semibold text-muted-foreground">{periodCount} زيارة</span>
                      </div>

                      {periodCount === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
                          لا توجد زيارات لهذا المندوب خلال الفترة المحددة.
                        </p>
                      ) : (
                        <ol className="space-y-3">
                          {selectedPromoter.periodVisits.map((visit) => (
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

                              <p className="mt-2">
                                <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">
                                  {visit.latitude.toFixed(5)}, {visit.longitude.toFixed(5)}
                                </span>
                              </p>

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
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {!hasInitialError && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground sm:px-6">
            <span>شارك رابط الصفحة مع مندوبي الدعاية لتسجيل زياراتهم.</span>
            <a
              href="/promoters"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-extrabold text-accent-strong underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <span dir="ltr">/promoters</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        )}
      </section>
    </div>
  )
}
