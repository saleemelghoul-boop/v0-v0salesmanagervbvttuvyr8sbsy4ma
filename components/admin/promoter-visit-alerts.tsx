"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  Timer,
  Trash2,
  Zap,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  compareVisitIntegrityPriority,
  formatObservedDuration,
  OUT_OF_RANGE_METERS,
  QUICK_PASS_DURATION_MS,
  VISIT_ALERT_LABELS,
  type VisitAlertKind,
  type VisitIntegrity,
} from "@/lib/promoter-visit-integrity"
import {
  dismissPromoterAlerts,
  EMPTY_PROMOTER_ALERT_DISMISSAL_RESULT,
  formatVisitDateTime,
  getVisitMapUrl,
  type PromoterAlertDismissalResult,
  type PromoterAlertDismissalTarget,
  type PromoterVisit,
} from "@/lib/promoter-visits"
import { PromoterVisitAlertBadges } from "@/components/admin/promoter-visit-alert-badges"
import { cn } from "@/lib/utils"

interface PromoterVisitAlertsProps {
  visits: PromoterVisit[]
  integrity: Map<string, VisitIntegrity>
  onDeleted?: (result: PromoterAlertDismissalResult) => Promise<unknown> | void
}

type AlertRow = { visit: PromoterVisit; integrity: VisitIntegrity }

const MAX_COLLAPSED_ROWS = 5

const FILTER_OPTIONS: {
  kind: VisitAlertKind
  icon: typeof AlertTriangle
  tone: string
  ring: string
  activeRing: string
}[] = [
  {
    kind: "out_of_range",
    icon: AlertTriangle,
    tone: "bg-destructive/10 text-destructive",
    ring: "ring-destructive/20",
    activeRing: "ring-destructive/60",
  },
  {
    kind: "quick_pass",
    icon: Zap,
    tone: "bg-accent-soft text-accent-strong",
    ring: "ring-accent/25",
    activeRing: "ring-accent/70",
  },
  {
    kind: "duplicate",
    icon: Copy,
    tone: "bg-primary/10 text-primary",
    ring: "ring-primary/20",
    activeRing: "ring-primary/60",
  },
]

function toDismissalTarget(row: AlertRow): PromoterAlertDismissalTarget {
  return {
    visitId: row.visit.id,
    alertKinds: row.integrity.alerts.map((alert) => alert.kind),
    activityId: row.integrity.activityId,
  }
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
}

export function PromoterVisitAlerts({ visits, integrity, onDeleted }: PromoterVisitAlertsProps) {
  const [activeFilter, setActiveFilter] = useState<VisitAlertKind | "all">("all")
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [pendingDeleteTargets, setPendingDeleteTargets] = useState<PromoterAlertDismissalTarget[] | null>(
    null,
  )
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState("")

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

  const filteredRows = useMemo(() => {
    const needle = normalizeSearch(query)
    return rows.filter((row) => {
      if (activeFilter !== "all" && !row.integrity.alerts.some((alert) => alert.kind === activeFilter)) {
        return false
      }
      if (!needle) return true
      return (
        normalizeSearch(row.visit.promoterName).includes(needle) ||
        normalizeSearch(row.visit.centerName).includes(needle)
      )
    })
  }, [rows, activeFilter, query])

  const selectableIds = useMemo(() => filteredRows.map((row) => row.visit.id), [filteredRows])

  const selectedIds = useMemo(
    () => selectableIds.filter((id) => selected.has(id)),
    [selectableIds, selected],
  )

  const selectedCount = selectedIds.length
  const allSelected = selectableIds.length > 0 && selectedCount === selectableIds.length
  const visibleRows = expanded ? filteredRows : filteredRows.slice(0, MAX_COLLAPSED_ROWS)
  const hasMoreRows = filteredRows.length > MAX_COLLAPSED_ROWS
  const hasActiveFilter = activeFilter !== "all" || query.trim().length > 0
  const pendingDeleteCount = pendingDeleteTargets?.length ?? 0

  const toggleFilter = (kind: VisitAlertKind) => {
    setActiveFilter((previous) => (previous === kind ? "all" : kind))
    setExpanded(false)
  }

  const clearFilters = () => {
    setActiveFilter("all")
    setQuery("")
    setExpanded(false)
  }

  const toggleRow = (visitId: string) => {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(visitId)) next.delete(visitId)
      else next.add(visitId)
      return next
    })
  }

  const toggleAll = () => {
    setSelected((previous) => {
      const next = new Set(previous)
      if (allSelected) {
        for (const id of selectableIds) next.delete(id)
      } else {
        for (const id of selectableIds) next.add(id)
      }
      return next
    })
  }

  const openDeleteDialog = (visitIds: string[]) => {
    if (visitIds.length === 0) return
    const wanted = new Set(visitIds)
    const targets = rows.filter((row) => wanted.has(row.visit.id)).map(toDismissalTarget)
    if (targets.length === 0) return
    setDeleteError("")
    setPendingDeleteTargets(targets)
  }

  const handleConfirmDelete = async () => {
    if (!pendingDeleteTargets || pendingDeleteTargets.length === 0 || deleting) return
    const targets = pendingDeleteTargets
    setDeleting(true)
    setDeleteError("")
    try {
      const result = await dismissPromoterAlerts(targets)
      const dismissedVisitIds = new Set(result.dismissedVisitIds)
      setSelected((previous) => {
        const next = new Set(previous)
        for (const visitId of dismissedVisitIds) next.delete(visitId)
        return next
      })

      const refreshFromDatabase = async () => {
        if (!onDeleted) return
        try {
          await onDeleted(result)
        } catch (refreshError) {
          console.error("[v0] Error refreshing promoter alerts after delete:", refreshError)
        }
      }

      if (result.failedVisitIds.length > 0) {
        await refreshFromDatabase()
        const message = `تم حذف ${result.dismissedVisitIds.length} تنبيه وتعذر حذف ${result.failedVisitIds.length}. قد تكون صلاحيات الحذف (RLS) على جدول notifications تمنع الباقي. حاول مرة أخرى.`
        setDeleteError(message)
        setPendingDeleteTargets(targets.filter((target) => !dismissedVisitIds.has(target.visitId)))
        toast.error(message)
        return
      }

      setPendingDeleteTargets(null)
      const activityNote =
        result.deletedActivityIds.length > 0
          ? ` مع حذف ${result.deletedActivityIds.length} سجل نشاط من قاعدة البيانات`
          : ""
      toast.success(
        `تم حذف ${result.dismissedVisitIds.length} تنبيه${activityNote} مع بقاء عدد زيارات كل مندوب كما هو`,
      )
      await refreshFromDatabase()
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "تعذر حذف التنبيهات. حاول مرة أخرى."
      setDeleteError(message)
      toast.error(message)
      if (onDeleted) {
        try {
          await onDeleted(EMPTY_PROMOTER_ALERT_DISMISSAL_RESULT)
        } catch {
          // Refreshing from the database is best-effort after a failed delete.
        }
      }
    } finally {
      setDeleting(false)
    }
  }

  const handleDialogOpenChange = (open: boolean) => {
    if (deleting) return
    if (!open) {
      setPendingDeleteTargets(null)
      setDeleteError("")
    }
  }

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

        <div
          role="group"
          aria-label="تصفية التنبيهات حسب النوع"
          className="flex flex-wrap items-center gap-2 lg:shrink-0"
        >
          {FILTER_OPTIONS.map((option) => {
            const isActive = activeFilter === option.kind
            const Icon = option.icon
            return (
              <button
                key={option.kind}
                type="button"
                aria-pressed={isActive}
                onClick={() => toggleFilter(option.kind)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                  option.tone,
                  isActive ? cn("shadow-sm ring-2", option.activeRing) : cn(option.ring, "hover:brightness-95"),
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {VISIT_ALERT_LABELS[option.kind]}: <span className="numeric">{counts[option.kind]}</span>
              </button>
            )
          })}
        </div>
      </div>

      <p className="border-b border-border bg-muted/30 px-4 py-2.5 text-xs leading-relaxed text-muted-foreground sm:px-6">
        الحدود المستخدمة: خارج النطاق عند تجاوز المسافة {OUT_OF_RANGE_METERS} م بعد خصم دقة تحديد الموقع، والمرور
        السريع عند مدة مرصودة أقل من {formatObservedDuration(QUICK_PASS_DURATION_MS)}. اضغط على أي شارة لفلترة
        التنبيهات. الحذف يزيل سجل النشاط (promoter_activity) من قاعدة البيانات ويحفظ معرف التنبيه كمخفي (dismissed)
        حتى لا يعود للظهور من الزيارات المحفوظة بعد التحديث، بينما تبقى سجلات promoter_visit_stat وتقارير الزيارات
        كما هي دون نقصان عدد زيارات أي مندوب.
      </p>

      <div className="flex flex-col gap-3 border-b border-border bg-muted/20 px-4 py-3 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setExpanded(false)
            }}
            placeholder="ابحث باسم المندوب أو المركز"
            aria-label="بحث في تنبيهات التحقق باسم المندوب أو المركز"
            className="h-9 rounded-xl bg-card ps-9 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            <span className="numeric font-extrabold text-foreground">{filteredRows.length}</span> تنبيه مطابق
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-full px-2 py-1 font-extrabold text-primary underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              إلغاء الفلترة
            </button>
          )}
        </div>
      </div>

      {filteredRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2.5 sm:px-6">
          <Label
            htmlFor="promoter-alert-select-all"
            className="flex cursor-pointer items-center gap-2 text-xs font-bold text-muted-foreground"
          >
            <Checkbox
              id="promoter-alert-select-all"
              checked={allSelected}
              onCheckedChange={toggleAll}
              aria-label="تحديد كل التنبيهات المعروضة"
            />
            تحديد الكل ({selectableIds.length})
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            {selectedCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => openDeleteDialog(selectedIds)}
                className="rounded-full font-bold"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                حذف المحدد ({selectedCount})
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openDeleteDialog(selectableIds)}
              className="rounded-full border-destructive/40 font-bold text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              مسح الكل ({selectableIds.length})
            </Button>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="px-4 py-5 text-sm text-muted-foreground sm:px-6">لا توجد تنبيهات في الفترة المحددة.</p>
      ) : filteredRows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-6 text-center sm:px-6">
          <p className="text-sm text-muted-foreground">لا توجد تنبيهات مطابقة للبحث أو الفلتر المحدد.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-extrabold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            إلغاء الفلترة وعرض الكل
          </button>
        </div>
      ) : (
        <>
          <ol className="divide-y divide-border">
            {visibleRows.map(({ visit, integrity: visitIntegrity }) => {
              const isSelected = selected.has(visit.id)
              const alertNames = visitIntegrity.alerts.map((alert) => alert.label).join("، ")
              return (
                <li
                  key={visit.id}
                  className={cn(
                    "flex items-start gap-2.5 px-4 py-2.5 transition-colors sm:items-center sm:gap-3 sm:px-6",
                    isSelected && "bg-destructive/5",
                  )}
                >
                  <Checkbox
                    className="mt-0.5 sm:mt-0"
                    checked={isSelected}
                    onCheckedChange={() => toggleRow(visit.id)}
                    aria-label={`تحديد تنبيه ${visit.promoterName} في ${visit.centerName || "مركز غير محدد"}`}
                  />

                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="max-w-full truncate text-sm font-extrabold text-foreground">
                      {visit.promoterName}
                    </p>
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-xs font-bold text-foreground/80">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="sr-only">المركز: </span>
                      <span className="truncate">{visit.centerName || "المركز غير محدد"}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">الوقت: </span>
                      <span className="numeric whitespace-nowrap">{formatVisitDateTime(visit.visitedAt)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Timer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">المدة المرصودة: </span>
                      <span className="numeric whitespace-nowrap font-bold text-foreground">
                        {visitIntegrity.observedDurationMs !== null
                          ? formatObservedDuration(visitIntegrity.observedDurationMs)
                          : "—"}
                      </span>
                    </span>
                    <PromoterVisitAlertBadges alerts={visitIntegrity.alerts} />
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={getVisitMapUrl(visit)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`فتح موقع زيارة ${visit.promoterName} على الخريطة`}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-accent-soft px-2.5 text-xs font-extrabold text-accent-strong transition hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      الخريطة
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openDeleteDialog([visit.id])}
                      aria-label={`حذف تنبيه ${visit.promoterName} (${alertNames})`}
                      title="حذف التنبيه"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ol>

          {hasMoreRows && (
            <div className="border-t border-border bg-muted/20 px-4 py-3 text-center sm:px-6">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setExpanded((previous) => !previous)}
                aria-expanded={expanded}
                className="rounded-full font-extrabold"
              >
                {expanded ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
                {expanded ? "عرض أقل" : `عرض الكل (${filteredRows.length})`}
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={pendingDeleteTargets !== null} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
          <DialogHeader className="space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <DialogTitle className="text-center text-lg font-extrabold">
                {pendingDeleteCount === 1 ? "حذف تنبيه التحقق" : "حذف تنبيهات التحقق المحددة"}
              </DialogTitle>
              <DialogDescription className="text-center leading-relaxed">
                {pendingDeleteCount === 1
                  ? "سيتم حذف سجل النشاط المرتبط بهذا التنبيه نهائياً من قاعدة البيانات، وحفظ التنبيه كمخفي (dismissed) حتى لا يعود للظهور بعد التحديث."
                  : `سيتم حذف سجلات النشاط المرتبطة بـ ${pendingDeleteCount} تنبيه نهائياً من قاعدة البيانات، وحفظها كمخفية (dismissed) حتى لا تعود للظهور بعد التحديث.`}
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm font-semibold leading-relaxed text-foreground">
            تبقى سجلات promoter_visit_stat وتقارير الزيارات كما هي، ولن ينقص عدد زيارات أي مندوب.
          </div>

          {deleteError && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm font-semibold text-destructive"
            >
              {deleteError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
              disabled={deleting}
            >
              إلغاء
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDelete} disabled={deleting}>
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              {deleting
                ? "جاري الحذف..."
                : pendingDeleteCount === 1
                  ? "حذف التنبيه"
                  : "حذف التنبيهات"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
