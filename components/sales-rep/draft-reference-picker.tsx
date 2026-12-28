"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { BookOpen, LayoutGrid, List as ListIcon, Loader2, Minus, Plus, RefreshCw, Search, X } from "lucide-react"
import { db, type Product, type ProductGroup } from "@/lib/database"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface DraftReferenceItem {
  productId: string
  name: string
  code?: string
  unit?: string
  quantity: number
  /** Brush type picked for dual-code items (Soft / Medium ...) */
  variantLabel?: string
  /** Single catalog code matching the picked type, e.g. 526 for Medium */
  variantCode?: string
}

export interface DraftCodeVariantOption {
  label: string
  code?: string
}

interface DraftReferencePickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: DraftReferenceItem[]
  onChange: (items: DraftReferenceItem[]) => void
}

interface DraftCatalog {
  groups: ProductGroup[]
  products: Product[]
}

const ALL_GROUPS = "all"
const MULTI_CODE_PATTERN = /^\d{2,4}(?:\s*[-–]\s*\d{2,4})+$/

export function parseMultiCodes(code?: string | null): string[] {
  const normalized = (code || "").trim()
  if (!MULTI_CODE_PATTERN.test(normalized)) return []
  return normalized.split(/\s*[-–]\s*/).filter(Boolean)
}

function parseVariantLabels(product: { name?: string; description?: string }): string[] {
  for (const source of [product.description, product.name]) {
    if (!source) continue
    const parenthesized = source.match(/\(([^)]+)\)/)
    const segment = parenthesized ? parenthesized[1] : source
    if (!/[/,]/.test(segment)) continue
    const labels = segment
      .split(/[/,]/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && part.length <= 24 && !/\d/.test(part))
    if (labels.length >= 2) return labels
  }
  return []
}

/**
 * Builds the quick-pick options for products whose code covers more than one
 * variant (e.g. "525-526" = Soft / Medium). Each option maps to the matching
 * single code in the same order as printed in the catalog.
 */
export function getBrushVariantOptions(product: {
  code?: string | null
  name?: string
  description?: string
}): DraftCodeVariantOption[] {
  const codes = parseMultiCodes(product.code)
  if (codes.length < 2) return []
  const parsedLabels = parseVariantLabels(product)
  const fallbackLabels = ["Soft", "Medium"]
  return codes.map((code, index) => ({
    label: parsedLabels[index] ?? fallbackLabels[index] ?? code,
    code,
  }))
}

function formatReferencePrice(price: number) {
  return Number.isFinite(price) ? price.toFixed(2) : "0.00"
}

/**
 * Formats one draft reference line for text_order, resolving the picked brush
 * type to its single code and flagging dual-code items that are still ambiguous.
 */
export function formatDraftReferenceLine(
  item: DraftReferenceItem,
  t: (key: string) => string,
): string {
  const hasMultipleCodes = parseMultiCodes(item.code).length >= 2
  const resolvedCode = item.variantCode || item.code
  const code = resolvedCode ? ` (${resolvedCode})` : ""
  const variantNote = item.variantLabel
    ? ` — ${item.variantLabel}`
    : hasMultipleCodes
      ? ` — ${t("draftPicker.typeUnspecified")}`
      : ""
  const unit = item.unit ? ` - ${item.unit}` : ""
  return `• ${item.name}${code}${variantNote}${unit} × ${item.quantity}`
}

async function fetchDraftCatalog(): Promise<DraftCatalog> {
  const [groups, products] = await Promise.all([db.getProductGroups(), db.getProducts()])
  return {
    groups: (Array.isArray(groups) ? groups : []).filter((group) => group.is_active !== false),
    products: (Array.isArray(products) ? products : []).filter((product) => product.is_active !== false),
  }
}

export function DraftReferencePicker({ open, onOpenChange, selected, onChange }: DraftReferencePickerProps) {
  const { t } = useLanguage()
  const [query, setQuery] = useState("")
  const [activeGroupId, setActiveGroupId] = useState(ALL_GROUPS)
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")

  const {
    data: catalog,
    error,
    isLoading,
    isValidating,
    mutate,
  } = useSWR<DraftCatalog>(open ? "draft-catalog-reference" : null, fetchDraftCatalog, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60000,
    keepPreviousData: true,
  })

  const groups = catalog?.groups ?? []
  const products = catalog?.products ?? []

  const selectedById = useMemo(() => new Map(selected.map((item) => [item.productId, item])), [selected])

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return products.filter((product) => {
      if (activeGroupId !== ALL_GROUPS && product.group_id !== activeGroupId) return false
      if (!normalizedQuery) return true
      return (
        product.name?.toLowerCase().includes(normalizedQuery) ||
        product.code?.toLowerCase().includes(normalizedQuery) ||
        product.description?.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [products, activeGroupId, query])

  const sections = useMemo(
    () =>
      groups
        .map((group) => ({
          group,
          items: filteredProducts.filter((product) => product.group_id === group.id),
        }))
        .filter((section) => section.items.length > 0),
    [groups, filteredProducts],
  )

  const setQuantity = (product: Product, nextQuantity: number) => {
    const quantity = Math.min(9999, Math.round(nextQuantity))
    if (quantity < 1) {
      onChange(selected.filter((item) => item.productId !== product.id))
      return
    }

    const existing = selectedById.get(product.id)
    if (existing) {
      onChange(selected.map((item) => (item.productId === product.id ? { ...item, quantity } : item)))
      return
    }

    onChange([
      ...selected,
      {
        productId: product.id,
        name: product.name,
        code: product.code || undefined,
        unit: product.unit || undefined,
        quantity,
      },
    ])
  }

  const setVariant = (product: Product, variant: DraftCodeVariantOption) => {
    const existing = selectedById.get(product.id)
    if (!existing) {
      onChange([
        ...selected,
        {
          productId: product.id,
          name: product.name,
          code: product.code || undefined,
          unit: product.unit || undefined,
          quantity: 1,
          variantLabel: variant.label,
          variantCode: variant.code,
        },
      ])
      return
    }

    const isSame = existing.variantLabel === variant.label && existing.variantCode === variant.code
    onChange(
      selected.map((item) =>
        item.productId === product.id
          ? {
              ...item,
              variantLabel: isSame ? undefined : variant.label,
              variantCode: isSame ? undefined : variant.code,
            }
          : item,
      ),
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 p-4 sm:max-w-2xl sm:p-6">
        <DialogHeader className="text-start">
          <div className="flex items-center gap-3 pr-10">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <BookOpen className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="font-bold">{t("draftPicker.title")}</DialogTitle>
              <DialogDescription className="mt-1 text-xs font-medium leading-relaxed">
                {t("draftPicker.description")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Label htmlFor="draft-reference-search" className="sr-only">
              {t("draftPicker.searchPlaceholder")}
            </Label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={2.5}
              aria-hidden="true"
            />
            <Input
              id="draft-reference-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("draftPicker.searchPlaceholder")}
              className="ps-9 pe-9 font-semibold"
            />
            {query && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="absolute end-1 top-1/2 h-8 w-8 -translate-y-1/2"
                onClick={() => setQuery("")}
                aria-label={t("draftPicker.clearSearch")}
              >
                <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              </Button>
            )}
          </div>

          <div
            role="group"
            aria-label={t("draftPicker.viewToggle")}
            className="flex shrink-0 items-center gap-1 rounded-xl border border-border bg-card p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              aria-label={t("draftPicker.viewGrid")}
              title={t("draftPicker.viewGrid")}
              onClick={() => setViewMode("grid")}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
                viewMode === "grid"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGrid className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              aria-label={t("draftPicker.viewList")}
              title={t("draftPicker.viewList")}
              onClick={() => setViewMode("list")}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
                viewMode === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ListIcon className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        </div>

        {groups.length > 0 && (
          <div
            role="group"
            aria-label={t("draftPicker.allGroups")}
            className="flex gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              aria-pressed={activeGroupId === ALL_GROUPS}
              onClick={() => setActiveGroupId(ALL_GROUPS)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                activeGroupId === ALL_GROUPS
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {t("draftPicker.allGroups")}
            </button>
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                aria-pressed={activeGroupId === group.id}
                onClick={() => setActiveGroupId(group.id)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                  activeGroupId === group.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {group.name}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[46vh] min-h-[180px] space-y-4 overflow-y-auto pe-1">
          {isLoading && !catalog ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm font-semibold text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2.5} aria-hidden="true" />
              {t("draftPicker.loading")}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-sm font-semibold text-muted-foreground">
              <p>{t("message.error")}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => mutate()} disabled={isValidating}>
                <RefreshCw className={cn("me-2 h-3.5 w-3.5", isValidating && "animate-spin")} strokeWidth={2.5} aria-hidden="true" />
                {t("createOrderView.refresh")}
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm font-semibold text-muted-foreground">
              <BookOpen className="h-8 w-8 text-muted-foreground/60" strokeWidth={2.25} aria-hidden="true" />
              {t("draftPicker.empty")}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-center text-sm font-semibold text-muted-foreground">
              {t("draftPicker.noResults")}
            </div>
          ) : (
            sections.map(({ group, items }) => (
              <section key={group.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-primary">{group.name}</h3>
                  <span className="numeric rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                    {items.length}
                  </span>
                </div>
                <ul className={cn(viewMode === "grid" ? "grid grid-cols-2 gap-2" : "space-y-2")}>
                  {items.map((product) => {
                    const selectedItem = selectedById.get(product.id)
                    const quantity = selectedItem?.quantity ?? 0
                    const variantOptions = getBrushVariantOptions(product)
                    const allVariantOptions: DraftCodeVariantOption[] =
                      variantOptions.length > 0
                        ? [...variantOptions, { label: t("draftPicker.brushOther") }]
                        : []
                    const isGrid = viewMode === "grid"
                    return (
                      <li
                        key={product.id}
                        className={cn(
                          "rounded-xl border px-3 py-2.5 transition-colors",
                          isGrid ? "flex flex-col gap-2" : "flex flex-wrap items-center justify-between gap-2",
                          selectedItem
                            ? "border-primary/40 bg-primary/[0.04]"
                            : "border-border/70 bg-card",
                        )}
                      >
                        <div className={cn("min-w-0", isGrid ? "w-full" : "flex-1 basis-40")}>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {product.code && (
                              <span className="numeric shrink-0 rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs font-bold text-secondary-foreground">
                                {product.code}
                              </span>
                            )}
                            <p
                              className={cn(
                                "min-w-0 text-sm font-bold leading-snug text-card-foreground",
                                isGrid ? "line-clamp-2" : "truncate",
                              )}
                              dir="auto"
                            >
                              {product.name}
                            </p>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted-foreground">
                            <span>
                              {t("draftPicker.referencePrice")}:{" "}
                              <span className="numeric font-bold" dir="ltr">
                                {formatReferencePrice(product.price)} DL
                              </span>
                            </span>
                            {product.unit && (
                              <span>
                                {t("draftPicker.unit")}: {product.unit}
                              </span>
                            )}
                          </div>
                        </div>

                        {allVariantOptions.length > 0 && (
                          <div className="flex w-full flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-muted-foreground">
                              {t("draftPicker.brushType")}:
                            </span>
                            {allVariantOptions.map((option) => {
                              const isActive =
                                selectedItem?.variantLabel === option.label &&
                                selectedItem?.variantCode === option.code
                              return (
                                <button
                                  key={option.label}
                                  type="button"
                                  dir="ltr"
                                  aria-pressed={isActive}
                                  aria-label={`${t("draftPicker.brushType")} ${option.label} ${product.name}`}
                                  onClick={() => setVariant(product, option)}
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors",
                                    isActive
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border bg-secondary/60 text-secondary-foreground hover:border-primary/50",
                                  )}
                                >
                                  {option.label}
                                  {option.code && (
                                    <span className="numeric font-mono text-[11px] font-bold opacity-80">
                                      {option.code}
                                    </span>
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        )}

                        {selectedItem ? (
                          <div
                            className={cn(
                              "flex items-center gap-1",
                              isGrid && "mt-auto w-full justify-between gap-0.5",
                            )}
                          >
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className={cn("h-8 w-8", isGrid && "h-7 w-7")}
                              onClick={() => setQuantity(product, quantity - 1)}
                              aria-label={`${t("draftPicker.decrease")} ${product.name}`}
                            >
                              <Minus className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                            </Button>
                            <span
                              className={cn(
                                "numeric text-center font-extrabold text-primary",
                                isGrid ? "min-w-5 text-sm" : "w-8 text-base",
                              )}
                              aria-live="polite"
                            >
                              {quantity}
                            </span>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className={cn("h-8 w-8", isGrid && "h-7 w-7")}
                              onClick={() => setQuantity(product, quantity + 1)}
                              aria-label={`${t("draftPicker.increase")} ${product.name}`}
                            >
                              <Plus className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className={cn(
                                "h-8 w-8 text-muted-foreground hover:text-destructive",
                                isGrid && "h-7 w-7",
                              )}
                              onClick={() => setQuantity(product, 0)}
                              aria-label={`${t("draftPicker.removeItem")} ${product.name}`}
                            >
                              <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn("gap-1.5 font-bold", isGrid && "mt-auto w-full")}
                            onClick={() => setQuantity(product, 1)}
                          >
                            <Plus className="h-4 w-4" strokeWidth={2.75} aria-hidden="true" />
                            {t("draftPicker.add")}
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))
          )}
        </div>

        <DialogFooter className="flex-row flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold text-muted-foreground">{t("draftPicker.selected")}</span>
            <span className="numeric rounded-full bg-primary/10 px-2.5 py-0.5 font-extrabold text-primary">
              {selected.length}
            </span>
            {selected.length > 0 && (
              <Button type="button" size="sm" variant="ghost" className="font-bold" onClick={() => onChange([])}>
                {t("draftPicker.clear")}
              </Button>
            )}
          </div>
          <Button type="button" className="font-bold" onClick={() => onOpenChange(false)}>
            {t("draftPicker.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
