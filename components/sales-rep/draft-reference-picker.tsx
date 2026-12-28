"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { BookOpen, Loader2, Minus, Plus, RefreshCw, Search, X } from "lucide-react"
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

function formatReferencePrice(price: number) {
  return Number.isFinite(price) ? price.toFixed(2) : "0.00"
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader className="text-start">
          <div className="flex items-center gap-3 pr-10">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <DialogTitle>{t("draftPicker.title")}</DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-relaxed">
                {t("draftPicker.description")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="relative">
          <Label htmlFor="draft-reference-search" className="sr-only">
            {t("draftPicker.searchPlaceholder")}
          </Label>
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="draft-reference-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("draftPicker.searchPlaceholder")}
            className="ps-9 pe-9"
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
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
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
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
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
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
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
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              {t("draftPicker.loading")}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-sm text-muted-foreground">
              <p>{t("message.error")}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => mutate()} disabled={isValidating}>
                <RefreshCw className={cn("me-2 h-3.5 w-3.5", isValidating && "animate-spin")} aria-hidden="true" />
                {t("createOrderView.refresh")}
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <BookOpen className="h-8 w-8 text-muted-foreground/60" aria-hidden="true" />
              {t("draftPicker.empty")}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-center text-sm text-muted-foreground">
              {t("draftPicker.noResults")}
            </div>
          ) : (
            sections.map(({ group, items }) => (
              <section key={group.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-primary">{group.name}</h3>
                  <span className="numeric rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                    {items.length}
                  </span>
                </div>
                <ul className="space-y-2">
                  {items.map((product) => {
                    const selectedItem = selectedById.get(product.id)
                    const quantity = selectedItem?.quantity ?? 0
                    return (
                      <li
                        key={product.id}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors",
                          selectedItem
                            ? "border-primary/40 bg-primary/[0.04]"
                            : "border-border/70 bg-card",
                        )}
                      >
                        <div className="min-w-0 flex-1 basis-40">
                          <div className="flex items-center gap-1.5">
                            {product.code && (
                              <span className="numeric shrink-0 rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-secondary-foreground">
                                {product.code}
                              </span>
                            )}
                            <p className="min-w-0 truncate text-sm font-semibold text-card-foreground" dir="auto">
                              {product.name}
                            </p>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                            <span>
                              {t("draftPicker.referencePrice")}:{" "}
                              <span className="numeric" dir="ltr">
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

                        {selectedItem ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-8 w-8"
                              onClick={() => setQuantity(product, quantity - 1)}
                              aria-label={`${t("draftPicker.decrease")} ${product.name}`}
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <span className="numeric w-8 text-center text-sm font-bold text-primary" aria-live="polite">
                              {quantity}
                            </span>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-8 w-8"
                              onClick={() => setQuantity(product, quantity + 1)}
                              aria-label={`${t("draftPicker.increase")} ${product.name}`}
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => setQuantity(product, 0)}
                              aria-label={`${t("draftPicker.removeItem")} ${product.name}`}
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                            onClick={() => setQuantity(product, 1)}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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
            <span className="text-muted-foreground">{t("draftPicker.selected")}</span>
            <span className="numeric rounded-full bg-primary/10 px-2.5 py-0.5 font-bold text-primary">
              {selected.length}
            </span>
            {selected.length > 0 && (
              <Button type="button" size="sm" variant="ghost" onClick={() => onChange([])}>
                {t("draftPicker.clear")}
              </Button>
            )}
          </div>
          <Button type="button" onClick={() => onOpenChange(false)}>
            {t("draftPicker.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
