"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react"
import { db, type Product, type ProductGroup } from "@/lib/database"
import { useLanguage } from "@/lib/language-context"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { QuantityInput, QuantityStepper } from "@/components/sales-rep/quantity-stepper"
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

export interface DraftReferencePart {
  label: string
  code?: string
  quantity: number
}

export interface DraftReferenceItem {
  productId: string
  name: string
  code?: string
  unit?: string
  quantity: number
  /** Indicative catalog price snapshot in DL */
  price?: number
  /** Brush type picked for dual-code items (Soft / Medium ...) */
  variantLabel?: string
  /** Single catalog code matching the picked type, e.g. 526 for Medium */
  variantCode?: string
  /** Mixed-mode quantities for dual-code items (e.g. Soft + Medium) */
  mixedQuantities?: DraftReferencePart[]
}

export interface DraftCodeVariantOption {
  label: string
  code?: string
  mixed?: boolean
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
  options?: { includePrice?: boolean },
): string {
  const unit = item.unit ? ` - ${item.unit}` : ""
  const priceNote =
    options?.includePrice && typeof item.price === "number" && Number.isFinite(item.price)
      ? ` — ${formatReferencePrice(item.price)} DL = ${formatReferencePrice(item.price * item.quantity)} DL`
      : ""
  const mixedParts = (item.mixedQuantities ?? []).filter((part) => part.quantity > 0)
  if (mixedParts.length > 0) {
    const details = mixedParts
      .map((part) => `${part.code ? `${part.code} ` : ""}${part.label}: ${part.quantity}`)
      .join(", ")
    return `• ${item.name} (${details})${unit}${priceNote}`
  }

  const hasMultipleCodes = parseMultiCodes(item.code).length >= 2
  const resolvedCode = item.variantCode || item.code
  const code = resolvedCode ? ` (${resolvedCode})` : ""
  const variantNote = item.variantLabel
    ? ` — ${item.variantLabel}`
    : hasMultipleCodes
      ? ` — ${t("draftPicker.typeUnspecified")}`
      : ""
  return `• ${item.name}${code}${variantNote}${unit} × ${item.quantity}${priceNote}`
}

function DraftProductImage({ product, isGrid }: { product: Product; isGrid: boolean }) {
  const [failed, setFailed] = useState(false)
  const imageUrl = product.image_url?.trim()

  if (!imageUrl || failed) return null

  return (
    <img
      src={imageUrl}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn(
        "shrink-0 rounded-xl border border-border/70 bg-muted object-cover",
        isGrid ? "aspect-[4/3] w-full" : "h-14 w-14",
      )}
    />
  )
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
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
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

  const normalizedQuery = query.trim().toLowerCase()
  const isSearching = normalizedQuery.length > 0

  const activeGroup = useMemo(
    () => (activeGroupId ? (groups.find((group) => group.id === activeGroupId) ?? null) : null),
    [groups, activeGroupId],
  )

  const productGroupById = useMemo(
    () => new Map(products.map((product) => [product.id, product.group_id ?? null])),
    [products],
  )

  const groupStats = useMemo(() => {
    const counts = new Map<string, number>()
    const selectedCounts = new Map<string, number>()
    for (const product of products) {
      if (!product.group_id) continue
      counts.set(product.group_id, (counts.get(product.group_id) ?? 0) + 1)
    }
    for (const item of selected) {
      const groupId = productGroupById.get(item.productId)
      if (!groupId) continue
      selectedCounts.set(groupId, (selectedCounts.get(groupId) ?? 0) + 1)
    }
    return { counts, selectedCounts }
  }, [products, selected, productGroupById])

  const groupProducts = useMemo(
    () => (activeGroup ? products.filter((product) => product.group_id === activeGroup.id) : []),
    [products, activeGroup],
  )

  const searchGroups = useMemo(
    () =>
      isSearching ? groups.filter((group) => group.name?.toLowerCase().includes(normalizedQuery)) : [],
    [groups, isSearching, normalizedQuery],
  )

  const searchSections = useMemo(() => {
    if (!isSearching) return []
    const matches = products.filter(
      (product) =>
        product.name?.toLowerCase().includes(normalizedQuery) ||
        product.code?.toLowerCase().includes(normalizedQuery) ||
        product.description?.toLowerCase().includes(normalizedQuery),
    )
    return groups
      .map((group) => ({
        group,
        items: matches.filter((product) => product.group_id === group.id),
      }))
      .filter((section) => section.items.length > 0)
  }, [groups, products, isSearching, normalizedQuery])

  const sections = useMemo(
    () =>
      isSearching ? searchSections : activeGroup ? [{ group: activeGroup, items: groupProducts }] : [],
    [isSearching, searchSections, activeGroup, groupProducts],
  )

  const hasSearchResults = searchGroups.length > 0 || searchSections.length > 0

  const setQuantity = (product: Product, nextQuantity: number) => {
    const quantity = Math.min(9999, Math.round(nextQuantity))
    if (quantity < 1) {
      onChange(selected.filter((item) => item.productId !== product.id))
      return
    }

    const existing = selectedById.get(product.id)
    if (existing) {
      onChange(
        selected.map((item) =>
          item.productId === product.id
            ? { ...item, price: item.price ?? product.price, quantity, mixedQuantities: undefined }
            : item,
        ),
      )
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
        price: product.price,
      },
    ])
  }

  const setVariant = (product: Product, variant: DraftCodeVariantOption) => {
    const existing = selectedById.get(product.id)

    if (variant.mixed) {
      if (existing?.mixedQuantities?.length) {
        onChange(
          selected.map((item) =>
            item.productId === product.id
              ? {
                  ...item,
                  price: item.price ?? product.price,
                  mixedQuantities: undefined,
                  variantLabel: undefined,
                  variantCode: undefined,
                  quantity: Math.max(1, item.quantity),
                }
              : item,
          ),
        )
        return
      }

      const variantChoices = getBrushVariantOptions(product)
      const matchedChoice = existing
        ? variantChoices.some(
            (choice) => choice.label === existing.variantLabel && choice.code === existing.variantCode,
          )
        : false
      const mixedQuantities: DraftReferencePart[] = variantChoices.map((option, index) => {
        if (existing?.variantLabel === option.label && existing?.variantCode === option.code) {
          return { label: option.label, code: option.code, quantity: existing.quantity }
        }
        if (existing && index === 0 && !matchedChoice) {
          return { label: option.label, code: option.code, quantity: existing.quantity }
        }
        return { label: option.label, code: option.code, quantity: existing ? 0 : index === 0 ? 1 : 0 }
      })
      const quantity = mixedQuantities.reduce((sum, part) => sum + part.quantity, 0)

      if (existing) {
        onChange(
          selected.map((item) =>
            item.productId === product.id
              ? {
                  ...item,
                  price: item.price ?? product.price,
                  mixedQuantities,
                  variantLabel: undefined,
                  variantCode: undefined,
                  quantity,
                }
              : item,
          ),
        )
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
          price: product.price,
          mixedQuantities,
        },
      ])
      return
    }

    if (!existing) {
      onChange([
        ...selected,
        {
          productId: product.id,
          name: product.name,
          code: product.code || undefined,
          unit: product.unit || undefined,
          quantity: 1,
          price: product.price,
          variantLabel: variant.label,
          variantCode: variant.code,
        },
      ])
      return
    }

    const isSame =
      !existing.mixedQuantities?.length &&
      existing.variantLabel === variant.label &&
      existing.variantCode === variant.code
    onChange(
      selected.map((item) =>
        item.productId === product.id
          ? {
              ...item,
              price: item.price ?? product.price,
              mixedQuantities: undefined,
              variantLabel: isSame ? undefined : variant.label,
              variantCode: isSame ? undefined : variant.code,
            }
          : item,
      ),
    )
  }

  const setMixedQuantity = (product: Product, partIndex: number, nextQuantity: number) => {
    const existing = selectedById.get(product.id)
    if (!existing?.mixedQuantities?.length) return

    const quantity = Math.min(9999, Math.max(0, Math.round(nextQuantity)))
    const mixedQuantities = existing.mixedQuantities.map((part, index) =>
      index === partIndex ? { ...part, quantity } : part,
    )
    const total = mixedQuantities.reduce((sum, part) => sum + part.quantity, 0)
    onChange(
      selected.map((item) =>
        item.productId === product.id ? { ...item, quantity: total, mixedQuantities } : item,
      ),
    )
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      const cleaned = selected.filter((item) => !item.mixedQuantities?.length || item.quantity > 0)
      if (cleaned.length !== selected.length) onChange(cleaned)
    }
    onOpenChange(nextOpen)
  }

  const openGroup = (groupId: string) => {
    setQuery("")
    setActiveGroupId(groupId)
  }

  const renderGroupCard = (group: ProductGroup) => {
    const itemCount = groupStats.counts.get(group.id) ?? 0
    const selectedCount = groupStats.selectedCounts.get(group.id) ?? 0
    const isGrid = viewMode === "grid"

    const groupIcon = (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
        <Layers className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
      </span>
    )
    const selectedBadge =
      selectedCount > 0 ? (
        <span
          title={`${t("draftPicker.selected")}: ${selectedCount}`}
          className="numeric inline-flex shrink-0 items-center rounded-full bg-primary px-2 py-0.5 text-[11px] font-extrabold text-primary-foreground"
        >
          <span className="sr-only">{t("draftPicker.selected")}: </span>
          {selectedCount}
        </span>
      ) : null
    const enterArrow = (
      <ChevronLeft
        className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:-translate-x-0.5"
        strokeWidth={2.5}
        aria-hidden="true"
      />
    )

    return (
      <li key={group.id}>
        <button
          type="button"
          onClick={() => openGroup(group.id)}
          aria-label={`${t("draftPicker.openGroup")} ${group.name} — ${itemCount} ${t("draftPicker.itemsUnit")}`}
          className={cn(
            "group flex w-full rounded-xl border-2 border-border/70 bg-card text-start transition-colors hover:border-primary/60 hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
            isGrid ? "flex-col gap-2.5 p-3" : "items-center justify-between gap-3 px-3 py-2.5",
          )}
        >
          {isGrid ? (
            <>
              <span className="flex w-full items-start justify-between gap-2">
                {groupIcon}
                {selectedBadge}
              </span>
              <span className="line-clamp-2 text-sm font-extrabold leading-snug text-card-foreground" dir="auto">
                {group.name}
              </span>
              <span className="flex w-full items-center justify-between gap-2 text-xs font-bold text-muted-foreground">
                <span className="numeric">
                  {itemCount} {t("draftPicker.itemsUnit")}
                </span>
                {enterArrow}
              </span>
            </>
          ) : (
            <>
              <span className="flex min-w-0 items-center gap-2.5">
                {groupIcon}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-extrabold text-card-foreground" dir="auto">
                    {group.name}
                  </span>
                  <span className="numeric block text-xs font-bold text-muted-foreground">
                    {itemCount} {t("draftPicker.itemsUnit")}
                  </span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {selectedBadge}
                {enterArrow}
              </span>
            </>
          )}
        </button>
      </li>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
            className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-border bg-secondary/60 p-1 shadow-sm"
          >
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              aria-label={t("draftPicker.viewGrid")}
              title={t("draftPicker.viewGrid")}
              onClick={() => setViewMode("grid")}
              className={cn(
                "flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold transition-colors sm:px-3",
                viewMode === "grid"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-card hover:text-foreground",
              )}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              <span>{t("draftPicker.gridShort")}</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              aria-label={t("draftPicker.viewList")}
              title={t("draftPicker.viewList")}
              onClick={() => setViewMode("list")}
              className={cn(
                "flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-extrabold transition-colors sm:px-3",
                viewMode === "list"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-card hover:text-foreground",
              )}
            >
              <ListIcon className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              <span>{t("draftPicker.listShort")}</span>
            </button>
          </div>
        </div>

        {!isSearching && activeGroup && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/40 px-2 py-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5 font-bold"
              onClick={() => setActiveGroupId(null)}
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              {t("draftPicker.backToGroups")}
            </Button>
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="truncate text-sm font-extrabold text-primary" dir="auto">
                {activeGroup.name}
              </h3>
              <span className="numeric shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                {groupProducts.length}
              </span>
            </div>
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
          ) : products.length === 0 || groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm font-semibold text-muted-foreground">
              <BookOpen className="h-8 w-8 text-muted-foreground/60" strokeWidth={2.25} aria-hidden="true" />
              {t("draftPicker.empty")}
            </div>
          ) : isSearching && !hasSearchResults ? (
            <div className="flex items-center justify-center py-10 text-center text-sm font-semibold text-muted-foreground">
              {t("draftPicker.noResults")}
            </div>
          ) : !isSearching && !activeGroup ? (
            <section className="space-y-2">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-primary">
                {t("draftPicker.groupsHeading")}
              </h3>
              <ul
                className={cn(
                  viewMode === "grid" ? "grid grid-cols-2 gap-2.5 sm:grid-cols-3" : "space-y-2",
                )}
              >
                {groups.map((group) => renderGroupCard(group))}
              </ul>
            </section>
          ) : (
            <>
              {isSearching && searchGroups.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-primary">
                    {t("draftPicker.groupsHeading")}
                  </h3>
                  <ul
                    className={cn(
                      viewMode === "grid" ? "grid grid-cols-2 gap-2.5 sm:grid-cols-3" : "space-y-2",
                    )}
                  >
                    {searchGroups.map((group) => renderGroupCard(group))}
                  </ul>
                </section>
              )}

              {isSearching && searchSections.length > 0 && (
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-primary">
                  {t("draftPicker.searchResults")}
                </h3>
              )}

              {!isSearching && activeGroup && groupProducts.length === 0 ? (
                <div className="flex items-center justify-center py-10 text-center text-sm font-semibold text-muted-foreground">
                  {t("draftPicker.groupEmpty")}
                </div>
              ) : (
                sections.map(({ group, items }) => (
                  <section key={group.id} className="space-y-2">
                    {isSearching && (
                      <div className="flex items-center justify-between gap-2">
                        <h4
                          className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground"
                          dir="auto"
                        >
                          {group.name}
                        </h4>
                        <span className="numeric rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                          {items.length}
                        </span>
                      </div>
                    )}
                    <ul className={cn(viewMode === "grid" ? "grid grid-cols-2 gap-2" : "space-y-2")}>
                  {items.map((product) => {
                    const selectedItem = selectedById.get(product.id)
                    const isMixed = Boolean(selectedItem?.mixedQuantities?.length)
                    const quantity = selectedItem?.quantity ?? 0
                    const variantOptions = getBrushVariantOptions(product)
                    const allVariantOptions: DraftCodeVariantOption[] =
                      variantOptions.length > 0
                        ? [
                            ...variantOptions,
                            { label: t("draftPicker.brushOther") },
                            { label: t("draftPicker.brushMixed"), mixed: true },
                          ]
                        : []
                    const isGrid = viewMode === "grid"

                    const removeButton = (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => setQuantity(product, 0)}
                        aria-label={`${t("draftPicker.removeItem")} ${product.name}`}
                      >
                        <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                      </Button>
                    )

                    const quantityControls = selectedItem ? (
                      isMixed ? (
                        <div className={cn("flex items-center gap-1.5", isGrid && "w-full justify-between")}>
                          <span className="numeric text-sm font-extrabold text-primary">
                            × {quantity}
                          </span>
                          {removeButton}
                        </div>
                      ) : (
                        <div className={cn("flex items-center gap-1", isGrid && "w-full justify-between gap-0.5")}>
                          <QuantityStepper
                            value={quantity}
                            onChange={(next) => setQuantity(product, next)}
                            decreaseLabel={`${t("draftPicker.decrease")} ${product.name}`}
                            increaseLabel={`${t("draftPicker.increase")} ${product.name}`}
                            inputLabel={`${t("draftPicker.quantity")} ${product.name}`}
                            compact
                          />
                          {removeButton}
                        </div>
                      )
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
                    )

                    return (
                      <li
                        key={product.id}
                        className={cn(
                          "flex flex-col gap-2 rounded-xl border px-3 py-2.5 transition-colors",
                          selectedItem ? "border-primary/40 bg-primary/[0.04]" : "border-border/70 bg-card",
                        )}
                      >
                        <div
                          className={cn(
                            "flex gap-2",
                            isGrid ? "flex-col" : "flex-wrap items-center justify-between",
                          )}
                        >
                          <DraftProductImage product={product} isGrid={isGrid} />
                          <div className={cn("min-w-0", isGrid ? "w-full" : "flex-1 basis-44")}>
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
                          {!isGrid && quantityControls}
                        </div>

                        {allVariantOptions.length > 0 && (
                          <div className="flex w-full flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-muted-foreground">
                              {t("draftPicker.brushType")}:
                            </span>
                            {allVariantOptions.map((option) => {
                              const isActive = option.mixed
                                ? isMixed
                                : !isMixed &&
                                  selectedItem?.variantLabel === option.label &&
                                  selectedItem?.variantCode === option.code
                              return (
                                <button
                                  key={option.mixed ? "mixed" : option.label}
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
                                  {option.mixed ? (
                                    <span className="numeric font-mono text-[11px] font-bold opacity-80">
                                      {variantOptions
                                        .map((variantOption) => variantOption.code)
                                        .filter(Boolean)
                                        .join("+")}
                                    </span>
                                  ) : option.code ? (
                                    <span className="numeric font-mono text-[11px] font-bold opacity-80">
                                      {option.code}
                                    </span>
                                  ) : null}
                                </button>
                              )
                            })}
                          </div>
                        )}

                        {isMixed && selectedItem?.mixedQuantities && (
                          <div className="grid w-full grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {selectedItem.mixedQuantities.map((part, index) => (
                              <label
                                key={`${part.code ?? part.label}-${index}`}
                                className="flex flex-col gap-1 rounded-lg border border-primary/25 bg-background/80 px-2 py-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-1.5 sm:py-1"
                              >
                                <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-foreground">
                                  <span className="truncate">{part.label}</span>
                                  {part.code && (
                                    <span className="numeric shrink-0 font-mono text-[10px] font-bold text-primary" dir="ltr">
                                      {part.code}
                                    </span>
                                  )}
                                </span>
                                <QuantityInput
                                  value={part.quantity}
                                  onChange={(next) => setMixedQuantity(product, index, next)}
                                  min={0}
                                  ariaLabel={`${t("draftPicker.quantity")} ${part.label} ${part.code ?? product.name}`}
                                  className="h-8 w-full px-1 text-center text-xs font-extrabold sm:h-7 sm:w-11"
                                />
                              </label>
                            ))}
                          </div>
                        )}

                        {isGrid && quantityControls}
                      </li>
                    )
                    })}
                    </ul>
                  </section>
                ))
              )}
            </>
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
          <Button type="button" className="font-bold" onClick={() => handleOpenChange(false)}>
            {t("draftPicker.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
