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

export function DraftReferencePicker({ open, onOpenChange, selected, onChange }: DraftReferencePickerProps) {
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
    