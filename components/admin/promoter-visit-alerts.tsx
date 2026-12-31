"use client"

import { useMemo } from "react"
import { Building2, Clock3, ExternalLink, MapPin, ShieldAlert } from "lucide-react"
import {
  compareVisitIntegrityPriority,
  formatDistanceMeters,
  formatObservedDuration,
  OUT_OF_RANGE_METERS,
  QUICK_PASS_DURATION_MS,
  type VisitAlertKind,
  type VisitIntegrity,
} from "@/lib/promoter-visit-integrity"
import { formatVisitDateTime, getVisitMapUrl, type PromoterVisit } from "@/lib/promoter-visits"
import { PromoterVisitAlertBadges } from "@/components/admin/promoter-visit-alert-badges"

interface PromoterVisitAlertsProps {
  visits: PromoterVisit[]
  integrity: Map<string, VisitIntegrity>
}

type AlertRow = { visit: PromoterVisit; integrity: VisitIntegrity }

export function PromoterVisitAlerts({ visits, integrity }: PromoterVisitAlertsProps) {
  const rows = useMemo<AlertRow[]>(
    () =>
      visits
        .map((visit) => ({ visit, integrity: integrity.get(visit.id) }))
        .filter((row): row is AlertRow => Boolean(row.integrity && row.integrity.alerts.length > 0))
        .sort(
          (a, b) =>
            compareVisitIntegrityPriority(a.integrity, b.integrity) ||
            new Date(b.visit.visitedAt).getTime() - new Date(a.visit.visitedAt).getTime(),
        ),
    [visits, integrity],
  )

  const counts = useMemo(() => {
    const result: Record<VisitAlertKind, number> = { out_of_range: 0, quick_pass: 0, duplicate: 0 }
    for (const row of rows) {
      for (const alert of row.integrity.alerts) result[alert.kind] += 1
    }
    return result
  }, [rows])

  return (
    <section
      aria-labelledby="promoter-visit-alerts-title"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/15">
            <ShieldAlert className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="promoter-visit-alerts-title" className="text-lg font-extrabold text-foreground sm:text-xl">
              تنبيهات التحقق من الزيارات
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              تُقرأ من سجلات نشاط صفحة المندوب: المدة المرصودة هي الفرق بين أقدم وأحدث نقطة بغض النظر عن ترتيب
              الإرسال، والمسافة عن المركز المجدول تُقاس بين نقطة فتح الصفحة وموقع المركز المسجل في الزيارة. الترتيب
              حسب المسافة عن المركز أولاً ثم الفارق الزمني.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-extrabold text-destructive">
            خارج النطاق: {counts.out_of_range}
          </span>
          <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-extrabold text-accent-strong">
            مرور سريع: {counts.quick_pass}
          </span>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
            تكرار: {counts.duplicate}
          </span>
        </div>
      </div>

      <p className="border-b border-border bg-muted/30 px-4 py-2.5 text-xs leading-relaxed text-muted-foreground sm:px-6">
        الحدود المستخدمة: خارج النطاق عند تجاوز المسافة {OUT_OF_RANGE_METERS} م بعد خصم دقة تحديد الموقع، والمرور
        السريع عند مدة مرصودة أقل من {formatObservedDuration(QUICK_PASS_DURATION_MS)}.
      </p>

      {rows.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted-foreground sm:px-6">لا توجد تنبيهات في الفترة المحددة.</p>
      ) : (
        <ol className="divide-y divide-border">
          {rows.map(({ visit, integrity: visitIntegrity }, index) => (
            <li key={visit.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4 sm:px-6">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-extrabold text-muted-foreground">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-sm font-extrabold text-foreground">{visit.promoterName}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-foreground/80">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    {visit.centerName || "المركز غير محدد"}
                  </span>
                </div>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{formatVisitDateTime(visit.visitedAt)}</span>
                  {visitIntegrity.distanceFromCenterMeters !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>المسافة عن المركز المجدول: {formatDistanceMeters(visitIntegrity.distanceFromCenterMeters)}</span>
                    </>
                  )}
                  {visitIntegrity.observedDurationMs !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>المدة المرصودة: {formatObservedDuration(visitIntegrity.observedDurationMs)}</span>
                    </>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <PromoterVisitAlertBadges alerts={visitIntegrity.alerts} />
                </div>
              </div>
              <a
                href={getVisitMapUrl(visit)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent-strong transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                الخريطة
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
