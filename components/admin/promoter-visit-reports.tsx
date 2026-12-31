"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangle,
  ClipboardList,
  FileSpreadsheet,
  Loader2,
  Trash2,
  UserRound,
  UsersRound,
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
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  downloadVisitReportsCsv,
  formatReportDate,
  formatReportTime,
} from "@/lib/promoter-visit-reports"
import { PromoterVisitAlertBadges } from "@/components/admin/promoter-visit-alert-badges"
import {
  buildVisitIntegrity,
  formatDistanceMeters,
  formatObservedDuration,
} from "@/lib/promoter-visit-integrity"
import {
  deletePromoterVisitReports,
  getPromoterKey,
  isVisitInPeriod,
  type PromoterActivityLog,
  type PromoterPeriod,
  type PromoterProfile,
  type PromoterVisit,
} from "@/lib/promoter-visits"
import { cn } from "@/lib/utils"

type ReportScope = "group" | "individual"
type ReportPeriod = "all" | PromoterPeriod

const SCOPE_OPTIONS: { value: ReportScope; label: string; icon: typeof UsersRound }[] = [
  { value: "group", label: "تقرير جماعي", icon: UsersRound },
  { value: "individual", label: "تقرير فردي", icon: UserRound },
]

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: "all", label: "كل الفترات" },
  { value: "daily", label: "اليوم" },
  { value: "weekly", label: "هذا الأسبوع" },
  { value: "monthly", label: "هذا الشهر" },
  { value: "yearly", label: "هذه السنة" },
]

interface PromoterVisitReportsProps {
  visits: PromoterVisit[]
  profiles: PromoterProfile[]
  activityLogs?: PromoterActivityLog[]
  dismissedAlertKeys?: ReadonlySet<string>
  onChanged: (deletedIds: string[]) => Promise<unknown> | void
}

export function PromoterVisitReports({
  visits,
  profiles,
  activityLogs = [],
  dismissedAlertKeys,
  onChanged,
}: PromoterVisitReportsProps) {
  const [scope, setScope] = useState<ReportScope>("group")
  const [period, setPeriod] = useState<ReportPeriod>("all")
  const [promoterKey, setPromoterKey] = useState<string>("")
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null)
  const [deletingReports, setDeletingReports] = useState(false)
  const [deleteError, setDeleteError] = useState("")

  const promoterOptions = useMemo(() => {
    const map = new Map<string, { key: string; name: string; phone: string }>()
    for (const profile of profiles) {
      map.set(profile.key, { key: profile.key, name: profile.name, phone: profile.phone })
    }
    for (const visit of visits) {
      const key = getPromoterKey(visit)
      if (!map.has(key)) map.set(key, { key, name: visit.promoterName, phone: visit.promoterPhone })
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "ar"))
  }, [visits, profiles])

  const activePromoterKey = promoterOptions.some((option) => option.key === promoterKey)
    ? promoterKey
    : (promoterOptions[0]?.key ?? "")

  const rows = useMemo(() => {
    const now = new Date()
    return visits
      .filter((visit) => !visit.reportHidden)
      .filter((visit) => period === "all" || isVisitInPeriod(visit.visitedAt, period, now))
      .filter((visit) => scope === "group" || getPromoterKey(visit) === activePromoterKey)
      .sort((a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime())
  }, [visits, period, scope, activePromoterKey])

  const integrity = useMemo(
    () => buildVisitIntegrity(visits, activityLogs, dismissedAlertKeys),
    [visits, activityLogs, dismissedAlertKeys],
  )

  const alertCount = useMemo(
    () =>
      rows.filter((visit) => (integrity.get(visit.id)?.alerts.length ?? 0) > 0).length,
    [rows, integrity],
  )

  const selectedIds = useMemo(
    () => rows.filter((visit) => selected.has(visit.id)).map((visit) => visit.id),
    [rows, selected],
  )
  const selectedCount = selectedIds.length
  const allSelected = rows.length > 0 && selectedCount === rows.length
  const pendingDeleteCount = pendingDeleteIds?.length ?? 0

  const toggleRow = (id: string) => {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    setSelected((previous) => {
      const next = new Set(previous)
      if (allSelected) {
        for (const visit of rows) next.delete(visit.id)
      } else {
        for (const visit of rows) next.add(visit.id)
      }
      return next
    })
  }

  const openDeleteDialog = (ids: string[]) => {
    if (ids.length === 0) return
    setDeleteError("")
    setPendingDeleteIds(ids)
  }

  const handleConfirmDelete = async () => {
    if (!pendingDeleteIds || pendingDeleteIds.length === 0 || deletingReports) return
    setDeletingReports(true)
    setDeleteError("")
    try {
      const removedCount = await deletePromoterVisitReports(pendingDeleteIds)
      const deletedIds = pendingDeleteIds
      setSelected((previous) => {
        const next = new Set(previous)
        for (const id of deletedIds) next.delete(id)
        return next
      })
      setPendingDeleteIds(null)
      await onChanged(deletedIds)
      toast.success(
        removedCount > 0
          ? `تم حذف ${removedCount} تقرير نهائياً مع بقاء عدد الزيارات في الإحصاءات`
          : "لم يعد التقرير موجوداً في القائمة",
      )
    } catch (error) {
      setDeleteError(
        error instanceof Error && error.message ? error.message : "تعذر حذف التقرير. حاول مرة أخرى.",
      )
    } finally {
      setDeletingReports(false)
    }
  }

  const handleExport = () => {
    if (rows.length === 0) return
    const scopePart = scope === "group" ? "group" : `individual-${activePromoterKey.replace(/[^a-z0-9]+/gi, "-")}`
    const fileName = `promoter-visit-reports-${scopePart}-${formatReportDate(new Date().toISOString())}.csv`
    downloadVisitReportsCsv(rows, fileName)
    toast.success(`تم تصدير ${rows.length} تقرير`)
  }

  const handleDialogOpenChange = (open: boolean) => {
    if (deletingReports) return
    if (!open) {
      setPendingDeleteIds(null)
      setDeleteError("")
    }
  }

  return (
    <section
      aria-labelledby="promoter-reports-title"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
    >
      <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong ring-1 ring-accent/15">
            <ClipboardList className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="promoter-reports-title" className="text-lg font-extrabold text-foreground sm:text-xl">
              تقارير الزيارات
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
              تقرير جماعي لكل المندوبين أو تقرير فردي لمندوب واحد يعرض اسم المندوب والتاريخ والوقت واسم المركز، مع
              تنبيهات التحقق من سجل النشاط (خارج النطاق، مرور سريع، تكرار) والمدة المرصودة لكل زيارة، وإمكانية التصدير
              وحذف التقرير نهائياً دون التأثير على عدد الزيارات في الإحصاءات.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleExport}
          disabled={rows.length === 0}
          className="shrink-0 rounded-full border-accent/40 bg-accent-soft font-extrabold text-accent-strong hover:bg-accent/20 hover:text-accent-strong"
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          تصدير التقرير (CSV)
        </Button>
      </div>

      <div className="flex flex-col gap-3 border-b border-border bg-muted/20 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="نوع التقرير"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl bg-muted p-1 sm:w-auto"
        >
          {SCOPE_OPTIONS.map((option) => {
            const isActive = scope === option.value
            const Icon = option.icon
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setScope(option.value)}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:text-sm",
                  isActive ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {option.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="promoter-report-period" className="sr-only">
            الفترة الزمنية
          </Label>
          <Select value={period} onValueChange={(value) => setPeriod(value as ReportPeriod)}>
            <SelectTrigger
              id="promoter-report-period"
              size="sm"
              className="w-36 rounded-xl bg-card font-bold"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIOD_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {scope === "individual" && (
            <>
              <Label htmlFor="promoter-report-promoter" className="sr-only">
                اختر المندوب
              </Label>
              <Select
                value={activePromoterKey}
                onValueChange={setPromoterKey}
                disabled={promoterOptions.length === 0}
              >
                <SelectTrigger
                  id="promoter-report-promoter"
                  size="sm"
                  className="w-48 rounded-xl bg-card font-bold"
                >
                  <SelectValue placeholder="اختر المندوب" />
                </SelectTrigger>
                <SelectContent>
                  {promoterOptions.map((option) => (
                    <SelectItem key={option.key} value={option.key}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3 text-sm sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span>
            <span className="font-extrabold text-foreground">{rows.length}</span>{" "}
            {scope === "group" ? "تقرير جماعي" : "تقرير فردي"}
          </span>
          {alertCount > 0 && (
            <span>
              <span className="font-extrabold text-destructive">{alertCount}</span> زيارة عليها تنبيه
            </span>
          )}
        </div>
        {rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <Label
              htmlFor="promoter-report-select-all"
              className="flex cursor-pointer items-center gap-2 text-xs font-bold text-muted-foreground"
            >
              <Checkbox
                id="promoter-report-select-all"
                checked={allSelected}
                onCheckedChange={toggleAll}
                aria-label="تحديد كل التقارير المعروضة"
              />
              تحديد الكل
            </Label>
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
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <ClipboardList className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-sm font-extrabold text-foreground">لا توجد تقارير زيارات مطابقة</h3>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {scope === "individual"
              ? "لا توجد زيارات مسجلة لهذا المندوب ضمن الفترة المحددة."
              : "لم تُسجل زيارات ضمن الفترة المحددة بعد."}
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border md:hidden">
            {rows.map((visit) => {
              const isSelected = selected.has(visit.id)
              return (
                <li
                  key={visit.id}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3.5 transition-colors",
                    isSelected && "bg-destructive/5",
                  )}
                >
                  <Checkbox
                    className="mt-1"
                    checked={isSelected}
                    onCheckedChange={() => toggleRow(visit.id)}
                    aria-label={`تحديد تقرير ${visit.promoterName} في ${visit.centerName || "مركز غير محدد"}`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-extrabold text-foreground">{visit.promoterName}</p>
                    <p className="break-words text-sm font-semibold text-foreground/85">
                      {visit.centerName || <span className="font-normal text-muted-foreground">المركز غير محدد</span>}
                    </p>
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="numeric">{formatReportDate(visit.visitedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="numeric">{formatReportTime(visit.visitedAt)}</span>
                    </p>
                    {(() => {
                      const visitIntegrity = integrity.get(visit.id)
                      if (!visitIntegrity) return null
                      const hasMetrics =
                        visitIntegrity.observedDurationMs !== null ||
                        visitIntegrity.distanceFromCenterMeters !== null
                      if (!hasMetrics && visitIntegrity.alerts.length === 0) return null
                      return (
                        <div className="space-y-1 pt-0.5">
                          <PromoterVisitAlertBadges alerts={visitIntegrity.alerts} />
                          <p className="flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                            {visitIntegrity.observedDurationMs !== null && (
                              <span>
                                المدة المرصودة:{" "}
                                <span className="numeric font-bold text-foreground">
                                  {formatObservedDuration(visitIntegrity.observedDurationMs)}
                                </span>
                              </span>
                            )}
                            {visitIntegrity.distanceFromCenterMeters !== null && (
                              <span>
                                المسافة عن المركز:{" "}
                                <span className="numeric font-bold text-foreground">
                                  {formatDistanceMeters(visitIntegrity.distanceFromCenterMeters)}
                                </span>
                              </span>
                            )}
                          </p>
                        </div>
                      )
                    })()}
                  </div>
                  <button
                    type="button"
                    onClick={() => openDeleteDialog([visit.id])}
                    aria-label={`حذف تقرير ${visit.promoterName} في ${visit.centerName || "مركز غير محدد"}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-muted/40 text-xs font-extrabold text-muted-foreground">
                <tr>
                  <th scope="col" className="w-12 px-4 py-3">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={toggleAll}
                      aria-label="تحديد كل التقارير المعروضة"
                    />
                  </th>
                  <th scope="col" className="px-3 py-3 text-start">
                    اسم المندوب
                  </th>
                  <th scope="col" className="px-3 py-3 text-start">
                    التاريخ
                  </th>
                  <th scope="col" className="px-3 py-3 text-start">
                    الوقت
                  </th>
                  <th scope="col" className="px-3 py-3 text-start">
                    اسم المركز
                  </th>
                  <th scope="col" className="px-3 py-3 text-start">
                    التنبيهات والمدة المرصودة
                  </th>
                  <th scope="col" className="w-16 px-3 py-3 text-center">
                    حذف
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((visit) => {
                  const isSelected = selected.has(visit.id)
                  return (
                    <tr
                      key={visit.id}
                      className={cn("transition-colors", isSelected ? "bg-destructive/5" : "hover:bg-secondary/25")}
                    >
                      <td className="px-4 py-3">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleRow(visit.id)}
                          aria-label={`تحديد تقرير ${visit.promoterName} في ${visit.centerName || "مركز غير محدد"}`}
                        />
                      </td>
                      <td className="px-3 py-3 font-bold text-foreground">{visit.promoterName}</td>
                      <td className="numeric px-3 py-3 text-foreground/85">{formatReportDate(visit.visitedAt)}</td>
                      <td className="numeric px-3 py-3 text-foreground/85">{formatReportTime(visit.visitedAt)}</td>
                      <td className="px-3 py-3 text-foreground/85">
                        {visit.centerName || <span className="text-muted-foreground">غير محدد</span>}
                      </td>
                      <td className="px-3 py-3">
                        {(() => {
                          const visitIntegrity = integrity.get(visit.id)
                          if (!visitIntegrity) return <span className="text-muted-foreground">—</span>
                          const hasMetrics =
                            visitIntegrity.observedDurationMs !== null ||
                            visitIntegrity.distanceFromCenterMeters !== null
                          if (!hasMetrics && visitIntegrity.alerts.length === 0) {
                            return <span className="text-muted-foreground">—</span>
                          }
                          return (
                            <div className="space-y-1">
                              <PromoterVisitAlertBadges alerts={visitIntegrity.alerts} />
                              <p className="flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                                {visitIntegrity.observedDurationMs !== null && (
                                  <span>
                                    المدة:{" "}
                                    <span className="numeric font-bold text-foreground">
                                      {formatObservedDuration(visitIntegrity.observedDurationMs)}
                                    </span>
                                  </span>
                                )}
                                {visitIntegrity.distanceFromCenterMeters !== null && (
                                  <span>
                                    المسافة:{" "}
                                    <span className="numeric font-bold text-foreground">
                                      {formatDistanceMeters(visitIntegrity.distanceFromCenterMeters)}
                                    </span>
                                  </span>
                                )}
                              </p>
                            </div>
                          )
                        })()}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => openDeleteDialog([visit.id])}
                          aria-label={`حذف تقرير ${visit.promoterName} في ${visit.centerName || "مركز غير محدد"}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Dialog open={pendingDeleteIds !== null} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
          <DialogHeader className="space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <DialogTitle className="text-center text-lg font-extrabold">
                {pendingDeleteCount === 1 ? "حذف التقرير" : "حذف التقارير المحددة"}
              </DialogTitle>
              <DialogDescription className="text-center leading-relaxed">
                {pendingDeleteCount === 1
                  ? "سيتم حذف تقرير الزيارة نهائياً من قاعدة البيانات."
                  : `سيتم حذف ${pendingDeleteCount} تقارير زيارات نهائياً من قاعدة البيانات.`}
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm font-semibold leading-relaxed text-foreground">
            لن يتغير عدد الزيارات في الإحصاءات، وسيبقى العدد كما هو بعد الحذف.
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
              disabled={deletingReports}
            >
              إلغاء
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDelete} disabled={deletingReports}>
              {deletingReports ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              {deletingReports ? "جاري الحذف..." : pendingDeleteCount === 1 ? "حذف التقرير" : "حذف التقارير"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
