"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import useSWR from "swr"
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react"
import { db, type Product, type ProductGroup } from "@/lib/database"
import { getForamenGroupImage } from "@/lib/foramen-group-images"
import { getForamenItemImage } from "@/lib/foramen-item-images"
import { useLanguage } from "@/lib/language-context"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { QuantityInput, QuantityStepper } from "@/components/sales-rep/quantity-stepper"
import { DraftHighlightCards } from "@/components/sales-rep/draft-highlight-cards"
import { DraftInfoLinks } from "@/components/sales-rep/draft-info-links"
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
  /** Read-only catalog browsing (dental centers portal): no quantity or selection controls */
  browseOnly?: boolean
  title?: string
  description?: string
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

type DraftVisualSize = "grid" | "list" | "sm"

function DraftVisual({
  candidates,
  size,
  frameClassName,
  imageClassName,
}: {
  candidates: string[]
  size: DraftVisualSize
  frameClassName?: string
  imageClassName?: string
}) {
  const [failedUrls, setFailedUrls] = useState<string[]>([])
  const imageUrl = candidates.find((url) => !failedUrls.includes(url))

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden bg-brand-white ring-1 ring-primary/10",
        size === "grid"
          ? "aspect-square w-full rounded-[1.75rem]"
          : size === "list"
            ? "h-[72px] w-[72px] rounded-2xl"
            : "h-10 w-10 rounded-xl",
        frameClassName,
      )}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() =>
            setFailedUrls((previous) => (previous.includes(imageUrl) ? previous : [...previous, imageUrl]))
          }
          className={cn("h-full w-full object-contain", size === "grid" ? "p-2" : "p-1", imageClassName)}
        />
      ) : (
        <Package
          className={cn(
            "text-brand-navy/80",
            size === "grid" ? "h-9 w-9" : size === "list" ? "h-7 w-7" : "h-5 w-5",
          )}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      )}
    </span>
  )
}

export function DraftProductVisual({
  product,
  groupName,
  size,
  frameClassName,
  imageClassName,
}: {
  product: Product
  groupName?: string | null
  size: "grid" | "list"
  frameClassName?: string
  imageClassName?: string
}) {
  const candidates = useMemo(
    () =>
      [
        product.image_url?.trim(),
        getForamenItemImage(product.code),
        getForamenGroupImage(groupName),
      ].filter((url): url is string => Boolean(url)),
    [product.image_url, product.code, groupName],
  )

  return (
    <DraftVisual
      candidates={candidates}
      size={size}
      frameClassName={frameClassName}
      imageClassName={imageClassName}
    />
  )
}

export function DraftGroupVisual({
  groupName,
  imageUrl,
  size = "grid",
  frameClassName,
  imageClassName,
}: {
  groupName?: string | null
  imageUrl?: string | null
  size?: DraftVisualSize
  frameClassName?: string
  imageClassName?: string
}) {
  const candidates = useMemo(
    () =>
      [imageUrl?.trim(), getForamenGroupImage(groupName)].filter((url): url is string =>
        Boolean(url),
      ),
    [imageUrl, groupName],
  )

  return (
    <DraftVisual
      candidates={candidates}
      size={size}
      frameClassName={frameClassName}
      imageClassName={imageClassName}
    />
  )
}

function GridQuantityControl({
  value,
  onChange,
  productName,
  t,
}: {
  value: number
  onChange: (value: number) => void
  productName: string
  t: (key: string) => string
}) {
  return (
    <div className="flex w-full items-center justify-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="outline"
        className="h-7 w-7 shrink-0 rounded-lg p-0"
        onClick={() => onChange(value - 1)}
        aria-label={`${t("draftPicker.decrease")} ${productName}`}
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
      </Button>
      <QuantityInput
        value={value}
        onChange={onChange}
        ariaLabel={`${t("draftPicker.quantity")} ${productName}`}
        className="h-7 w-9 px-0 text-center text-xs font-extrabold"
      />
      <Button
        type="button"
        size="icon"
        variant="outline"
        className="h-7 w-7 shrink-0 rounded-lg p-0"
        onClick={() => onChange(value + 1)}
        aria-label={`${t("draftPicker.increase")} ${productName}`}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
      </Button>
    </div>
  )
}

async function fetchDraftCatalog(): Promise<DraftCatalog> {
  const [groups, products] = await Promise.all([db.getProductGroups(), db.getProducts()])
  return {
    groups: (Array.isArray(groups) ? groups : []).filter((group) => group.is_active !== false),
    products: (Array.isArray(products) ? products : []).filter((product) => product.is_active !== false),
  }
}

export function DraftReferencePicker({
  open,
  onOpenChange,
  selected,
  onChange,
  browseOnly = false,
  title,
  description,
}: DraftReferencePickerProps) {
  const { t } = useLanguage()
  const [query, setQuery] = useState("")
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const contentRef = useRef<HTMLElement>(null)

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
    if (!nextOpen && !browseOnly) {
      const cleaned = selected.filter((item) => !item.mixedQuantities?.length || item.quantity > 0)
      if (cleaned.length !== selected.length) onChange(cleaned)
    }
    onOpenChange(nextOpen)
  }

  const openGroup = (groupId: string) => {
    setQuery("")
    setActiveGroupId(groupId)
  }

  const rootRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(handleOpenChange)
  closeRef.current = handleOpenChange

  useHistoryOverlay(open, () => closeRef.current(false), "draft-picker")
  useHistoryOverlay(open && activeGroupId !== null, () => setActiveGroupId(null), "draft-picker-group")

  useEffect(() => {
    if (!open) return
    const root = rootRef.current
    if (!root) return
    const previousOverflow = document.body.style.overflow
    const previousActive = document.activeElement as HTMLElement | null
    document.body.style.overflow = "hidden"
    root.focus({ preventScroll: true })

    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeRef.current(false)
        return
      }
      if (event.key !== "Tab") return
      const items = Array.from(root.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (el) => el.offsetParent !== null,
      )
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const inside = active instanceof HTMLElement && active !== root && root.contains(active)
      if (!inside) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown)
      previousActive?.focus?.()
    }
  }, [open])

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 })
  }, [activeGroupId])

  if (!open) return null

  const isGrid = viewMode === "grid"
  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-sky focus-visible:ring-offset-2 focus-visible:ring-offset-background"

  const renderRemoveButton = (product: Product, className?: string) => (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className={cn(
        "h-7 w-7 rounded-full border border-border/70 bg-card/95 p-0 text-muted-foreground shadow-sm hover:text-destructive",
        className,
      )}
      onClick={() => setQuantity(product, 0)}
      aria-label={`${t("draftPicker.removeItem")} ${product.name}`}
    >
      <X className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
    </Button>
  )

  const renderVariantChips = (
    product: Product,
    selectedItem: DraftReferenceItem | undefined,
    variantOptions: DraftCodeVariantOption[],
    allVariantOptions: DraftCodeVariantOption[],
  ) => {
    if (allVariantOptions.length === 0) return null
    const isMixed = Boolean(selectedItem?.mixedQuantities?.length)
    return (
      <div
        className={cn(
          "flex flex-wrap items-center",
          isGrid
            ? "mt-2 justify-center gap-1"
            : "mt-3 gap-1.5 border-t border-border/60 pt-2.5",
        )}
      >
        {!isGrid && (
          <span className="text-[11px] font-bold text-muted-foreground">{t("draftPicker.brushType")}:</span>
        )}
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
                "inline-flex items-center whitespace-nowrap rounded-full border font-bold transition-colors",
                focusRing,
                isGrid ? "gap-0.5 px-2 py-0.5 text-[10px]" : "gap-1 px-2.5 py-1 text-[11px]",
                isActive
                  ? "border-brand-navy bg-brand-navy text-white"
                  : "border-border bg-secondary/60 text-secondary-foreground hover:border-brand-sky/60",
              )}
            >
              {option.label}
              {option.mixed ? (
                <span className="numeric font-mono text-[9px] font-bold opacity-80 sm:text-[10px]">
                  {variantOptions
                    .map((variantOption) => variantOption.code)
                    .filter(Boolean)
                    .join("+")}
                </span>
              ) : option.code ? (
                <span className="numeric font-mono text-[9px] font-bold opacity-80 sm:text-[10px]">
                  {option.code}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    )
  }

  const renderMixedParts = (product: Product, selectedItem: DraftReferenceItem | undefined) => {
    if (!selectedItem?.mixedQuantities?.length) return null
    return (
      <div
        className={cn(
          "mt-2 grid gap-1.5",
          isGrid ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2",
        )}
      >
        {selectedItem.mixedQuantities.map((part, index) => (
          <label
            key={`${part.code ?? part.label}-${index}`}
            className={cn(
              "flex items-center justify-between gap-1.5 rounded-xl border border-brand-sky/30 bg-secondary/50 px-2 py-1.5",
              !isGrid && "sm:rounded-2xl sm:px-3",
            )}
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
              className={cn(
                "text-center font-extrabold",
                isGrid ? "h-7 w-9 px-0 text-[11px]" : "h-8 w-12 px-1 text-xs",
              )}
            />
          </label>
        ))}
      </div>
    )
  }

  const renderGroupTile = (group: ProductGroup) => {
    const itemCount = groupStats.counts.get(group.id) ?? 0
    const selectedCount = groupStats.selectedCounts.get(group.id) ?? 0
    const groupImage = getForamenGroupImage(group.name)
    const selectedBadge = (placement: "inset" | "corner") =>
      selectedCount > 0 ? (
        <span
          title={`${t("draftPicker.selected")}: ${selectedCount}`}
          className={cn(
            "absolute z-10 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-navy px-1.5 text-white shadow-sm ring-2 ring-background",
            placement === "inset" ? "start-1 top-1" : "-start-1.5 -top-1.5",
          )}
        >
          <span className="sr-only">{t("draftPicker.selected")}: </span>
          <span className="numeric text-[11px] font-extrabold">{selectedCount}</span>
        </span>
      ) : null

    if (isGrid) {
      return (
        <li key={group.id} className="min-w-0">
          <button
            type="button"
            onClick={() => openGroup(group.id)}
            aria-label={`${t("draftPicker.openGroup")} ${group.name} — ${itemCount} ${t("draftPicker.itemsUnit")}`}
            className={cn(
              "group flex h-full w-full flex-col items-center gap-2 rounded-2xl border-2 border-[#F59E0B] bg-card p-2.5 text-center transition hover:border-amber-600 active:scale-[0.97] dark:border-amber-500",
              focusRing,
            )}
          >
            <span className="relative flex aspect-square w-full items-center justify-center rounded-[1.5rem] bg-brand-white ring-1 ring-brand-sky/25 transition group-hover:ring-2 group-hover:ring-brand-sky/50">
              {groupImage ? (
                <span className="absolute inset-0 overflow-hidden rounded-[1.5rem]" aria-hidden="true">
                  <Image
                    src={groupImage}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 136px, (min-width: 640px) 152px, 33vw"
                    draggable={false}
                    className="object-contain p-1.5 transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </span>
              ) : (
                <Layers className="h-8 w-8 text-brand-navy/80" strokeWidth={1.9} aria-hidden="true" />
              )}
              {selectedBadge("inset")}
            </span>
            <span
              className="line-clamp-2 w-full break-words text-[13px] font-bold leading-snug text-card-foreground"
              dir="auto"
            >
              {group.name}
            </span>
            <span className="numeric text-[11px] font-semibold text-muted-foreground">
              {itemCount} {t("draftPicker.itemsUnit")}
            </span>
          </button>
        </li>
      )
    }

    return (
      <li key={group.id}>
        <button
          type="button"
          onClick={() => openGroup(group.id)}
          aria-label={`${t("draftPicker.openGroup")} ${group.name} — ${itemCount} ${t("draftPicker.itemsUnit")}`}
          className={cn(
            "group flex w-full items-center gap-3 rounded-2xl border-2 border-[#F59E0B] bg-card p-3 text-start transition hover:border-amber-600 active:scale-[0.99] dark:border-amber-500",
            focusRing,
          )}
        >
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-white ring-1 ring-primary/10">
            {groupImage ? (
              <Image
                src={groupImage}
                alt=""
                fill
                sizes="56px"
                draggable={false}
                className="object-contain p-1"
                aria-hidden="true"
              />
            ) : (
              <Layers className="h-6 w-6 text-brand-navy/80" strokeWidth={1.9} aria-hidden="true" />
            )}
            {selectedBadge("corner")}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-extrabold text-card-foreground" dir="auto">
              {group.name}
            </span>
            <span className="numeric mt-0.5 block text-xs font-semibold text-muted-foreground">
              {itemCount} {t("draftPicker.itemsUnit")}
            </span>
          </span>
          <ChevronLeft
            className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:-translate-x-0.5"
            strokeWidth={2.5}
            aria-hidden="true"
          />
        </button>
      </li>
    )
  }

  const renderProductCard = (product: Product, groupName?: string) => {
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

    if (isGrid) {
      return (
        <li
          key={product.id}
          className="flex min-w-0 flex-col rounded-2xl border-2 border-[#F59E0B] bg-card p-2 transition hover:border-amber-600 dark:border-amber-500"
        >
          <div className="relative">
            {browseOnly ? (
              <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[1.75rem] bg-card">
                <DraftProductVisual product={product} groupName={groupName} size="grid" />
              </div>
            ) : selectedItem ? (
              <div
                className={cn(
                  "relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[1.75rem] bg-card ring-2 ring-brand-sky",
                  isMixed && "ring-brand-sky/60",
                )}
              >
                <DraftProductVisual product={product} groupName={groupName} size="grid" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setQuantity(product, 1)}
                aria-label={`${t("draftPicker.add")} ${product.name}`}
                className={cn(
                  "group relative block w-full overflow-hidden rounded-[1.75rem] transition active:scale-[0.97]",
                  focusRing,
                )}
              >
                <DraftProductVisual product={product} groupName={groupName} size="grid" />
                <span className="absolute bottom-1.5 end-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-brand-navy text-white shadow-md transition group-hover:scale-105">
                  <Plus className="h-4 w-4" strokeWidth={2.75} aria-hidden="true" />
                </span>
              </button>
            )}
            {!browseOnly && selectedItem && (
              <>
                <span className="absolute start-1.5 top-1.5 inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-navy px-1.5 text-white shadow-sm">
                  <span className="numeric text-xs font-extrabold">{quantity}</span>
                </span>
                {renderRemoveButton(product, "absolute end-1.5 top-1.5")}
              </>
            )}
          </div>

          <div className="mt-2 flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
            {product.code && (
              <span className="numeric rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-secondary-foreground">
                {product.code}
              </span>
            )}
            <p
              className="line-clamp-2 w-full text-[13px] font-bold leading-snug text-card-foreground"
              dir="auto"
            >
              {product.name}
            </p>
            <span className="numeric text-[11px] font-semibold text-muted-foreground" dir="ltr">
              {formatReferencePrice(product.price)} DL
            </span>
            {!browseOnly && selectedItem && !isMixed && (
              <div className="mt-1 w-full max-w-[124px]">
                <GridQuantityControl
                  value={quantity}
                  onChange={(next) => setQuantity(product, next)}
                  productName={product.name}
                  t={t}
                />
              </div>
            )}
            {!browseOnly && isMixed && (
              <span className="numeric mt-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-extrabold text-primary">
                × {quantity}
              </span>
            )}
          </div>

          {!browseOnly && renderVariantChips(product, selectedItem, variantOptions, allVariantOptions)}
          {!browseOnly && renderMixedParts(product, selectedItem)}
        </li>
      )
    }

    return (
      <li
        key={product.id}
        className={cn(
          "rounded-3xl border bg-card p-3 shadow-[0_2px_12px_rgba(15,23,42,0.05)] transition-colors",
          selectedItem ? "border-brand-sky/60 ring-1 ring-brand-sky/20" : "border-border/80",
        )}
      >
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {browseOnly ? (
              <span className="block overflow-hidden rounded-2xl ring-1 ring-primary/10">
                <DraftProductVisual product={product} groupName={groupName} size="list" />
              </span>
            ) : selectedItem ? (
              <span className="block overflow-hidden rounded-2xl ring-2 ring-brand-sky">
                <DraftProductVisual product={product} groupName={groupName} size="list" />
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setQuantity(product, 1)}
                aria-label={`${t("draftPicker.add")} ${product.name}`}
                className={cn("block rounded-2xl transition active:scale-[0.97]", focusRing)}
              >
                <DraftProductVisual product={product} groupName={groupName} size="list" />
              </button>
            )}
            {!browseOnly && selectedItem && (
              <>
                <span className="absolute -start-1.5 -top-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-navy px-1.5 text-white shadow-sm ring-2 ring-background">
                  <span className="numeric text-[11px] font-extrabold">{quantity}</span>
                </span>
                {renderRemoveButton(product, "absolute -end-1.5 -top-1.5 h-6 w-6")}
              </>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {product.code && (
                <span className="numeric shrink-0 rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold text-secondary-foreground">
                  {product.code}
                </span>
              )}
              <p
                className="line-clamp-2 min-w-0 text-sm font-bold leading-snug text-card-foreground"
                dir="auto"
              >
                {product.name}
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-muted-foreground">
              <span>
                {t("draftPicker.referencePrice")}:{" "}
                <span className="numeric font-bold text-foreground" dir="ltr">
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

          {!browseOnly && (
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              {selectedItem ? (
                isMixed ? (
                  <span className="numeric rounded-2xl bg-secondary px-3.5 py-2 text-sm font-extrabold text-primary">
                    × {quantity}
                  </span>
                ) : (
                  <QuantityStepper
                    value={quantity}
                    onChange={(next) => setQuantity(product, next)}
                    decreaseLabel={`${t("draftPicker.decrease")} ${product.name}`}
                    increaseLabel={`${t("draftPicker.increase")} ${product.name}`}
                    inputLabel={`${t("draftPicker.quantity")} ${product.name}`}
                    compact
                  />
                )
              ) : (
                <Button
                  type="button"
                  onClick={() => setQuantity(product, 1)}
                  className={cn(
                    "h-11 rounded-2xl bg-secondary px-4 text-sm font-extrabold text-primary shadow-none hover:bg-secondary/75",
                    focusRing,
                  )}
                >
                  <Plus className="me-1.5 h-4 w-4" strokeWidth={2.75} aria-hidden="true" />
                  {t("draftPicker.add")}
                </Button>
              )}
            </div>
          )}
        </div>

        {!browseOnly && renderVariantChips(product, selectedItem, variantOptions, allVariantOptions)}
        {!browseOnly && renderMixedParts(product, selectedItem)}
      </li>
    )
  }

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-picker-title"
      className="draft-picker-surface fixed inset-0 z-[80] flex h-[100dvh] min-h-screen w-full flex-col overflow-hidden bg-background text-foreground outline-none"
    >
      <header className="sticky top-0 z-30 shrink-0 border-b border-border/70 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="mx-auto w-full max-w-4xl px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              aria-label={t("draftPicker.back")}
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary shadow-sm transition hover:border-brand-sky/60 active:scale-95",
                focusRing,
              )}
            >
              <ChevronRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              <h1
                id="draft-picker-title"
                className="truncate text-lg font-extrabold leading-tight text-primary sm:text-xl"
              >
                {title ?? t("draftPicker.title")}
              </h1>
              <p className="mt-0.5 line-clamp-1 text-[11px] font-medium leading-relaxed text-muted-foreground sm:text-xs">
                {description ?? t("draftPicker.description")}
              </p>
            </div>
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary sm:flex">
              <BookOpen className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Label htmlFor="draft-reference-search" className="sr-only">
                {t("draftPicker.searchPlaceholder")}
              </Label>
              <Search
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <Input
                id="draft-reference-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("draftPicker.searchPlaceholder")}
                className="h-12 rounded-2xl bg-card ps-10 pe-10 text-sm font-semibold shadow-sm focus-visible:border-brand-sky focus-visible:ring-brand-sky/25"
              />
              {query && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute end-1.5 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full p-0"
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
              className="flex shrink-0 items-center gap-1 rounded-2xl border-2 border-border bg-secondary/60 p-1"
            >
              <button
                type="button"
                aria-pressed={viewMode === "grid"}
                aria-label={t("draftPicker.viewGrid")}
                title={t("draftPicker.viewGrid")}
                onClick={() => setViewMode("grid")}
                className={cn(
                  "flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition-colors sm:px-3",
                  focusRing,
                  viewMode === "grid"
                    ? "bg-brand-navy text-white shadow-sm"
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
                  "flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold transition-colors sm:px-3",
                  focusRing,
                  viewMode === "list"
                    ? "bg-brand-navy text-white shadow-sm"
                    : "text-muted-foreground hover:bg-card hover:text-foreground",
                )}
              >
                <ListIcon className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span>{t("draftPicker.listShort")}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main ref={contentRef} className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-4xl px-4 pb-8 pt-4 sm:px-6">
          {!isSearching && activeGroup && (
            <div className="mb-4 flex items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={cn("h-9 gap-1.5 rounded-2xl font-bold", focusRing)}
                onClick={() => setActiveGroupId(null)}
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                {t("draftPicker.backToGroups")}
              </Button>
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="truncate text-base font-extrabold text-primary" dir="auto">
                  {activeGroup.name}
                </h2>
                <span className="numeric shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                  {groupProducts.length}
                </span>
              </div>
            </div>
          )}

          {isLoading && !catalog ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm font-semibold text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2.5} aria-hidden="true" />
              {t("draftPicker.loading")}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm font-semibold text-muted-foreground">
              <p>{t("message.error")}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => mutate()} disabled={isValidating}>
                <RefreshCw
                  className={cn("me-2 h-3.5 w-3.5", isValidating && "animate-spin")}
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
                {t("createOrderView.refresh")}
              </Button>
            </div>
          ) : products.length === 0 || groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-sm font-semibold text-muted-foreground">
              <BookOpen className="h-8 w-8 text-muted-foreground/60" strokeWidth={2.25} aria-hidden="true" />
              {t("draftPicker.empty")}
            </div>
          ) : isSearching && !hasSearchResults ? (
            <div className="flex items-center justify-center py-16 text-center text-sm font-semibold text-muted-foreground">
              {t("draftPicker.noResults")}
            </div>
          ) : !isSearching && !activeGroup ? (
            <>
              <DraftInfoLinks className="mb-3" />
              <DraftHighlightCards className="mb-6" />
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-[13px] font-extrabold tracking-wide text-primary">
                    {t("draftPicker.groupsHeading")}
                  </h2>
                  <span className="numeric rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-secondary-foreground">
                    {groups.length}
                  </span>
                </div>
                <ul
                  className={cn(
                    isGrid
                      ? "grid grid-cols-2 gap-x-3 gap-y-5 min-[360px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
                      : "space-y-2.5",
                  )}
                >
                  {groups.map((group) => renderGroupTile(group))}
                </ul>
              </section>
            </>
          ) : (
            <>
              {isSearching && searchGroups.length > 0 && (
                <section className="mb-6">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-extrabold tracking-wide text-primary">
                      {t("draftPicker.groupsHeading")}
                    </h2>
                    <span className="numeric rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-secondary-foreground">
                      {searchGroups.length}
                    </span>
                  </div>
                  <ul
                    className={cn(
                      isGrid
                        ? "grid grid-cols-2 gap-x-3 gap-y-5 min-[360px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
                        : "space-y-2.5",
                    )}
                  >
                    {searchGroups.map((group) => renderGroupTile(group))}
                  </ul>
                </section>
              )}

              {isSearching && searchSections.length > 0 && (
                <h2 className="mb-3 text-[13px] font-extrabold tracking-wide text-primary">
                  {t("draftPicker.searchResults")}
                </h2>
              )}

              {!isSearching && activeGroup && groupProducts.length === 0 ? (
                <div className="flex items-center justify-center py-16 text-center text-sm font-semibold text-muted-foreground">
                  {t("draftPicker.groupEmpty")}
                </div>
              ) : (
                <div className="space-y-6">
                  {sections.map(({ group, items }) => (
                    <section key={group.id}>
                      {isSearching && (
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <h3
                            className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground"
                            dir="auto"
                          >
                            {group.name}
                          </h3>
                          <span className="numeric rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
                            {items.length}
                          </span>
                        </div>
                      )}
                      <ul
                        className={cn(
                          isGrid
                            ? "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4"
                            : "space-y-2.5",
                        )}
                      >
                        {items.map((product) => renderProductCard(product, group.name))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <footer className="sticky bottom-0 z-30 shrink-0 border-t border-border/70 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        {browseOnly ? (
          <div className="mx-auto flex w-full max-w-4xl items-center gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 sm:px-6">
            <p className="min-w-0 flex-1 text-xs font-bold leading-relaxed text-muted-foreground sm:text-sm">
              {t("portal.browseHint")}
            </p>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className={cn(
                "inline-flex h-12 min-w-[7.5rem] shrink-0 items-center justify-center rounded-2xl bg-brand-navy px-8 text-base font-extrabold text-white shadow-lg shadow-brand-navy/25 transition active:scale-[0.98]",
                focusRing,
              )}
            >
              {t("portal.draftClose")}
            </button>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-4xl items-center gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-xs font-bold text-muted-foreground sm:text-sm">
                {t("draftPicker.selected")}
              </span>
              <span className="numeric inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-secondary px-2 text-sm font-extrabold text-primary">
                {selected.length}
              </span>
              {selected.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={cn("h-8 rounded-xl px-2 text-xs font-bold text-muted-foreground", focusRing)}
                  onClick={() => onChange([])}
                >
                  {t("draftPicker.clear")}
                </Button>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className={cn(
                "ms-auto inline-flex h-12 min-w-[7.5rem] shrink-0 items-center justify-center rounded-2xl bg-brand-navy px-8 text-base font-extrabold text-white shadow-lg shadow-brand-navy/25 transition active:scale-[0.98]",
                focusRing,
              )}
            >
              {t("draftPicker.done")}
            </button>
          </div>
        )}
      </footer>
    </div>
  )
}
