"use client"

import { useEffect, useId, useState } from "react"
import { ChevronDown, Edit, Trash2 } from "lucide-react"
import type { Product } from "@/lib/database"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export type ProductViewMode = "grid" | "list"

interface ProductCardProps {
  product: Product
  viewMode: ProductViewMode
  expanded: boolean
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}

function formatPrice(price: number) {
  return Number.isFinite(price) ? price.toFixed(2) : "0.00"
}

export function ProductCard({ product, viewMode, expanded, onToggle, onEdit, onDelete }: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const detailsId = useId()
  const imageUrl = product.image_url?.trim()
  const showImage = Boolean(imageUrl) && !imageFailed

  useEffect(() => {
    setImageFailed(false)
  }, [product.image_url])

  return (
    <Card
      className={cn(
        "gap-0 overflow-hidden rounded-xl border-border/80 py-0 shadow-sm hover:shadow-md",
        expanded && "ring-1 ring-primary/25",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={detailsId}
        className={cn(
          "group w-full cursor-pointer text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
          viewMode === "grid" ? "flex h-full flex-col" : "flex items-center gap-3 p-3",
        )}
      >
        {showImage && viewMode === "grid" && (
          <span className="block w-full overflow-hidden bg-muted">
            <img
              src={imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </span>
        )}
        {showImage && viewMode === "list" && (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-14 w-14 shrink-0 rounded-xl border border-border/70 bg-muted object-cover"
          />
        )}
        <span
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            viewMode === "grid" ? "w-full p-2.5" : "justify-center",
          )}
        >
          <span className="flex items-start justify-between gap-1.5">
            <span className="min-w-0 flex-1">
              {product.code && (
                <span
                  dir="auto"
                  className="numeric inline-block max-w-full truncate rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-4 text-secondary-foreground"
                >
                  {product.code}
                </span>
              )}
              <span
                dir="auto"
                className={cn(
                  "block text-sm font-semibold leading-snug text-card-foreground",
                  product.code && "mt-1",
                  viewMode === "list" ? "line-clamp-1" : "line-clamp-2",
                )}
              >
                {product.name}
              </span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                expanded && "rotate-180 text-primary",
              )}
            />
          </span>
          <span className="numeric mt-2 inline-flex items-baseline gap-1 text-sm font-bold text-primary">
            {formatPrice(product.price)}
            <span className="text-[11px] font-semibold text-muted-foreground">DL</span>
          </span>
        </span>
      </button>

      {expanded && (
        <div id={detailsId} className="border-t border-border/70 bg-muted/20 px-2.5 pb-2.5 pt-2">
          {product.description && (
            <p className="text-xs leading-relaxed text-muted-foreground" dir="auto">
              {product.description}
            </p>
          )}
          {product.unit && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              الوحدة:{" "}
              <span dir="auto" className="font-medium text-foreground">
                {product.unit}
              </span>
            </p>
          )}
          {!product.description && !product.unit && (
            <p className="text-[11px] text-muted-foreground">لا توجد تفاصيل إضافية لهذا الصنف</p>
          )}
          <div className="mt-2.5 flex items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={onEdit} className="h-8 flex-1 gap-1.5 text-xs">
              <Edit className="h-3.5 w-3.5" aria-hidden="true" />
              تعديل
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onDelete}
              aria-label={`حذف ${product.name}`}
              className="h-8 w-8 shrink-0 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
