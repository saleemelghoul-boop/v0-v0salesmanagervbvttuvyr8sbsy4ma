"use client"

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react"
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  Loader2,
} from "lucide-react"
import { db, type Product, type ProductGroup } from "@/lib/database"
import {
  FORAMEN_DRAFT_PDF,
  FORAMEN_DRAFT_TOTALS,
  verifyForamenDraftPdfFile,
} from "@/lib/foramen-draft-catalog"
import {
  buildDraftImportPlan,
  summarizeDraftImportPlan,
  type DraftImportPlanGroup,
} from "@/lib/draft-catalog-merge"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface DraftImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: ProductGroup[]
  products: Product[]
  onImported: () => Promise<void> | void
}

interface DraftImportResult {
  groupsCreated: number
  productsCreated: number
  skippedExisting: number
}

type FileCheckState =
  | { status: "idle"; message: string }
  | { status: "checking"; message: string }
  | { status: "ok"; message: string }
  | { status: "error"; message: string }

function formatArabicCount(count: number, forms: { one: string; two: string; few: string; many: string }) {
  if (count === 1) return forms.one
  if (count === 2) return forms.two
  if (count >= 3 && count <= 10) return `${count} ${forms.few}`
  return `${count} ${forms.many}`
}

function buildImportResultMessage({ groupsCreated, productsCreated, skippedExisting }: DraftImportResult) {
  const parts: string[] = []
  if (groupsCreated > 0) {
    parts.push(
      formatArabicCount(groupsCreated, { one: "مجموعة واحدة", two: "مجموعتان", few: "مجموعات", many: "مجموعة" }),
    )
  }
  if (productsCreated > 0) {
    parts.push(
      formatArabicCount(productsCreated, { one: "صنف واحد", two: "صنفان", few: "أصناف", many: "صنفاً" }),
    )
  }
  const skipped =
    skippedExisting > 0
      ? `، مع تخطي ${formatArabicCount(skippedExisting, {
          one: "صنف واحد موجود مسبقاً",
          two: "صنفين موجودين مسبقاً",
          few: "أصناف موجودة مسبقاً",
          many: "صنفاً موجوداً مسبقاً",
        })}`
      : ""
  return `تمت إضافة ${parts.join(" و")}${skipped}. تم تحديث عدّاد «عدد الأصناف» في المجموعات.`
}

function PlanStat({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-xl border p-2 text-center",
        highlight ? "border-primary/30 bg-primary/5" : "border-border bg-muted/30",
      )}
    >
      <p className={cn("numeric text-base font-bold", highlight ? "text-primary" : "text-foreground")}>{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

export function DraftImportDialog({ open, onOpenChange, groups, products, onImported }: DraftImportDialogProps) {
  const [plan, setPlan] = useState<DraftImportPlanGroup[]>([])
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set())
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [result, setResult] = useState<DraftImportResult | null>(null)
  const [fileCheck, setFileCheck] = useState<FileCheckState>({ status: "idle", message: "" })
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const nextPlan = buildDraftImportPlan(groups, products)
    setPlan(nextPlan)
    setSelectedKeys(
      new Set(nextPlan.flatMap((group) => group.items.filter((item) => item.status === "new").map((item) => item.key))),
    )
    setCollapsedSections(new Set())
    setResult(null)
    setErrorMessage("")
    setFileCheck({ status: "idle", message: "" })
    // الخطة تُلتقط مرة واحدة عند فتح النافذة حتى لا تُفقد اختيارات المستخدم عند التحديث الدوري للبيانات
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const summary = useMemo(() => summarizeDraftImportPlan(plan), [plan])

  const selectableKeys = useMemo(
    () => plan.flatMap((group) => group.items.filter((item) => item.status === "new").map((item) => item.key)),
    [plan],
  )

  const selectedGroups = useMemo(
    () =>
      plan
        .map((group) => ({
          group,
          items: group.items.filter((item) => item.status === "new" && selectedKeys.has(item.key)),
        }))
        .filter((entry) => entry.items.length > 0),
    [plan, selectedKeys],
  )

  const totalSelected = useMemo(
    () => selectedGroups.reduce((total, entry) => total + entry.items.length, 0),
    [selectedGroups],
  )

  const toggleItem = (key: string, checked: boolean) => {
    setSelectedKeys((previous) => {
      const next = new Set(previous)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const toggleGroup = (group: DraftImportPlanGroup, checked: boolean) => {
    setSelectedKeys((previous) => {
      const next = new Set(previous)
      group.items
        .filter((item) => item.status === "new")
        .forEach((item) => {
          if (checked) next.add(item.key)
          else next.delete(item.key)
        })
      return next
    })
  }

  const toggleSectionCollapsed = (sectionId: string) => {
    setCollapsedSections((previous) => {
      const next = new Set(previous)
      if (next.has(sectionId)) next.delete(sectionId)
      else next.add(sectionId)
      return next
    })
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    setFileCheck({ status: "checking", message: "" })
    const check = await verifyForamenDraftPdfFile(file)
    setFileCheck({ status: check.ok ? "ok" : "error", message: check.message })
  }

  const handleImport = async () => {
    if (isSaving || selectedGroups.length === 0) return
    setIsSaving(true)
    setErrorMessage("")

    try {
      let nextSortOrder = groups.reduce((max, group) => Math.max(max, group.sort_order ?? 0), 0)
      const groupIdBySection = new Map<string, string>()

      plan.forEach((group) => {
        if (group.status === "merge" && group.existingGroupId) {
          groupIdBySection.set(group.sectionId, group.existingGroupId)
        }
      })

      let groupsCreated = 0
      for (const { group } of selectedGroups) {
        if (groupIdBySection.has(group.sectionId)) continue
        nextSortOrder += 1
        const created = await db.addProductGroup({
          name: group.name,
          description: group.descriptionAr,
          sort_order: nextSortOrder,
          is_active: true,
        })
        if (!created?.id) throw new Error(`تعذر إنشاء المجموعة: ${group.name}`)
        groupIdBySection.set(group.sectionId, created.id)
        groupsCreated += 1
      }

      const payload: Partial<Product>[] = []
      for (const { group, items } of selectedGroups) {
        const groupId = groupIdBySection.get(group.sectionId)
        if (!groupId) throw new Error(`تعذر تحديد المجموعة: ${group.name}`)
        const baseSortOrder = products
          .filter((product) => product.group_id === groupId)
          .reduce((max, product) => Math.max(max, product.sort_order ?? 0), 0)

        items.forEach((item, index) => {
          const order = baseSortOrder + index + 1
          payload.push({
            group_id: groupId,
            name: item.name,
            code: item.code,
            price: item.price,
            description: item.description,
            unit: "",
            sort_order: order,
            display_order: order,
            is_active: true,
          })
        })
      }

      await db.addProducts(payload)
      await onImported()
      setResult({
        groupsCreated,
        productsCreated: payload.length,
        skippedExisting: summary.existingItems,
      })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "تعذر إتمام الاستيراد. حاول مرة أخرى.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSaving) return
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent
        className="sm:max-w-3xl [&>*]:min-w-0"
        style={{
          display: "flex",
          flexDirection: "column",
          maxHeight: "94dvh",
          overflow: "hidden",
          gap: "1rem",
          padding: "1rem",
        }}
        showCloseButton={!isSaving}
      >
        {result ? (
          <>
            <DialogHeader className="shrink-0 ps-8">
              <DialogTitle>تم استيراد كتالوج FORAMEN</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center gap-3 overflow-y-auto py-4 text-center">
              <CheckCircle2 className="h-12 w-12 text-primary" aria-hidden="true" />
              <div className="space-y-2">
                <p className="text-base font-semibold">تم تحديث الدرافت بنجاح</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {buildImportResultMessage(result)}
                </p>
              </div>
              <Button type="button" className="mt-2 w-full sm:w-40" onClick={() => onOpenChange(false)}>
                تم
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="shrink-0 ps-8">
              <DialogTitle>استيراد كتالوج FORAMEN من PDF</DialogTitle>
              <DialogDescription>
                معاينة المجموعات والأصناف قبل حفظها في الدرافت. الأصناف الموجودة مسبقاً لن تُعدَّل.
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pe-1">
              <div className="min-w-0 rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex flex-wrap items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm font-semibold break-words" dir="auto">
                      {FORAMEN_DRAFT_PDF.fileName}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {FORAMEN_DRAFT_PDF.format} • {FORAMEN_DRAFT_PDF.paperSize} • صفحتان •{" "}
                      {FORAMEN_DRAFT_TOTALS.groups} مجموعة / {FORAMEN_DRAFT_TOTALS.items} صنفاً
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    onChange={handleFileChange}
                    aria-label="اختيار ملف PDF للتحقق من مطابقته للكتالوج"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={fileCheck.status === "checking" || isSaving}
                    className="shrink-0"
                  >
                    {fileCheck.status === "checking" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileUp className="h-4 w-4" />
                    )}
                    التحقق من الملف
                  </Button>
                </div>
                {fileCheck.status === "ok" && (
                  <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {fileCheck.message}
                  </p>
                )}
                {fileCheck.status === "error" && (
                  <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {fileCheck.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <PlanStat label="مجموعات جديدة" value={summary.newGroups} />
                <PlanStat label="مجموعات تُدمج" value={summary.mergedGroups} />
                <PlanStat label="أصناف جديدة" value={summary.newItems} highlight />
                <PlanStat label="أصناف موجودة تُتخطى" value={summary.existingItems} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  حدّد المجموعات أو الأصناف التي تريد إضافتها، ثم اضغط «استيراد ودمج».
                </p>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedKeys(new Set(selectableKeys))}
                    disabled={selectableKeys.length === 0 || selectedKeys.size === selectableKeys.length || isSaving}
                  >
                    تحديد الكل
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedKeys(new Set())}
                    disabled={selectedKeys.size === 0 || isSaving}
                  >
                    إلغاء التحديد
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {plan.map((group) => {
                  const newItems = group.items.filter((item) => item.status === "new")
                  const existingCount = group.items.length - newItems.length
                  const selectedInGroup = newItems.filter((item) => selectedKeys.has(item.key)).length
                  const isCollapsed = collapsedSections.has(group.sectionId)
                  const groupChecked: boolean | "indeterminate" =
                    newItems.length === 0 || selectedInGroup === 0
                      ? false
                      : selectedInGroup === newItems.length
                        ? true
                        : "indeterminate"

                  return (
                    <Card key={group.sectionId}>
                      <CardContent className="p-3 sm:p-4">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={groupChecked}
                            disabled={newItems.length === 0 || isSaving}
                            onCheckedChange={(checked) => toggleGroup(group, checked === true)}
                            aria-label={`تحديد أصناف مجموعة ${group.name}`}
                            className="mt-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <h3 className="text-sm font-semibold sm:text-base" dir="auto">
                                {group.name}
                              </h3>
                              <Badge variant={group.status === "new" ? "default" : "secondary"}>
                                {group.status === "new" ? "مجموعة جديدة" : "دمج مع مجموعة موجودة"}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {group.status === "merge" ? (
                                <>
                                  تُدمج مع: <span className="font-medium text-foreground" dir="auto">
                                    {group.existingGroupName}
                                  </span>
                                </>
                              ) : (
                                group.descriptionAr
                              )}
                            </p>
                            <p className="numeric mt-1 text-xs text-muted-foreground">
                              جديد: {newItems.length} • موجود: {existingCount} • المحدد: {selectedInGroup}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => toggleSectionCollapsed(group.sectionId)}
                            aria-expanded={!isCollapsed}
                            aria-label={isCollapsed ? `عرض أصناف ${group.name}` : `طيّ أصناف ${group.name}`}
                            className="shrink-0"
                          >
                            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                          </Button>
                        </div>

                        {!isCollapsed && (
                          <ul className="mt-3 space-y-2 border-t border-border pt-3">
                            {group.items.map((item) => {
                              const isExisting = item.status === "existing"
                              const isSelected = selectedKeys.has(item.key)

                              return (
                                <li
                                  key={item.key}
                                  className={cn(
                                    "flex items-start gap-3 rounded-lg border p-2.5",
                                    isExisting ? "border-border bg-muted/40" : "border-border bg-background",
                                  )}
                                >
                                  <Checkbox
                                    checked={isExisting ? false : isSelected}
                                    disabled={isExisting || isSaving}
                                    onCheckedChange={(checked) => toggleItem(item.key, checked === true)}
                                    aria-label={`تحديد الصنف ${item.name}`}
                                    className="mt-0.5"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <span className="numeric rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs font-semibold text-secondary-foreground">
                                        {item.code}
                                      </span>
                                      <span className="text-sm font-medium" dir="auto">
                                        {item.name}
                                      </span>
                                      {isExisting && <Badge variant="outline">موجود</Badge>}
                                    </div>
                                    {item.description && (
                                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground" dir="auto">
                                        {item.description}
                                      </p>
                                    )}
                                    {isExisting && (
                                      <p className="mt-1 text-xs text-muted-foreground">
                                        موجود مسبقاً في المجموعة:{" "}
                                        <span className="font-medium text-foreground" dir="auto">
                                          {item.existingProductName}
                                        </span>
                                      </p>
                                    )}
                                  </div>
                                  <div className="shrink-0 whitespace-nowrap">
                                    <span className="numeric text-sm font-semibold">{item.price.toFixed(2)}</span>
                                    <span className="ms-1 text-xs text-muted-foreground">د.ع</span>
                                  </div>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {errorMessage}
                </p>
              )}
            </div>

            <DialogFooter
              className="shrink-0 border-t border-border pt-3"
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
            >
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
                إلغاء
              </Button>
              <Button type="button" onClick={handleImport} disabled={totalSelected === 0 || isSaving}>
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                {isSaving ? "جاري الحفظ..." : `استيراد ودمج (${totalSelected})`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
