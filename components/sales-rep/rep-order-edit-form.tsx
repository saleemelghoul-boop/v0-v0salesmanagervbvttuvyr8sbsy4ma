"use client"

import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { BookOpen, ImagePlus, Loader2, Save, X } from "lucide-react"
import { db, type Order } from "@/lib/database"
import {
  buildOrderImagePath,
  createOrderImageKey,
  deleteUnusedOrderImages,
  getOrderImagePathFromUrl,
  getOrderImageUploadErrorMessage,
  uploadOrderImage,
} from "@/lib/order-image-upload"
import { useLanguage } from "@/lib/language-context"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { QuantityInput, QuantityStepper } from "@/components/sales-rep/quantity-stepper"
import {
  DraftReferencePicker,
  formatDraftReferenceLine,
  type DraftReferenceItem,
} from "@/components/sales-rep/draft-reference-picker"
import {
  buildRepOrderText,
  getRepOrderItemLabel,
  parseRepOrderContent,
  parseRepOrderItemQuantity,
  setRepOrderItemQuantity,
  type RepOrderItemLine,
} from "@/lib/rep-order-edit"

interface RepOrderEditFormProps {
  order: Order
  ownerId: string
  editorName?: string
  onSaved: (order: Order) => void
  onCancel: () => void
  onLocked: () => void
}

function stripBullet(line: string) {
  return line.replace(/^•\s*/, "").trim()
}

export function RepOrderEditForm({ order, ownerId, editorName, onSaved, onCancel, onLocked }: RepOrderEditFormProps) {
  const { t } = useLanguage()
  const { toast } = useToast()
  const initial = parseRepOrderContent(order.text_order)
  const [notes, setNotes] = useState(initial.notes)
  const [lines, setLines] = useState<RepOrderItemLine[]>(initial.items)
  const [addedItems, setAddedItems] = useState<DraftReferenceItem[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [images, setImages] = useState<string[]>(() => order.images ?? [])
  const [uploadingImages, setUploadingImages] = useState(false)
  const [uploadProgress, setUploadProgress] = useState({ completed: 0, total: 0 })
  const persistedImagePathsRef = useRef<Set<string>>(
    new Set(
      (order.images ?? [])
        .map((image) => getOrderImagePathFromUrl(image))
        .filter((path): path is string => Boolean(path)),
    ),
  )
  const pendingUploadPathsRef = useRef<Set<string>>(new Set())
  const removedImagePathsRef = useRef<Set<string>>(new Set())

  // Uploads that were never saved are removed from storage when the form closes.
  useEffect(() => {
    const pendingPaths = pendingUploadPathsRef
    return () => {
      const paths = Array.from(pendingPaths.current)
      pendingPaths.current.clear()
      if (paths.length > 0) void deleteUnusedOrderImages(paths)
    }
  }, [])

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAddImages = () => {
    if (uploadingImages || saving) return
    fileInputRef.current?.click()
  }

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ""
    if (files.length === 0) return

    const folder = `orders/${ownerId}/order-${order.id}`
    setUploadingImages(true)
    setUploadProgress({ completed: 0, total: files.length })
    let completed = 0
    const failures: unknown[] = []

    try {
      const uploads = files.map(async (file) => {
        const path = buildOrderImagePath(folder, createOrderImageKey("image"))
        try {
          const imageUrl = await uploadOrderImage(file, path)
          pendingUploadPathsRef.current.add(path)
          return imageUrl
        } catch (error) {
          console.error("[v0] Rep order edit image upload error:", error)
          failures.push(error)
          return null
        } finally {
          completed += 1
          setUploadProgress({ completed, total: files.length })
        }
      })

      const uploadedImages = (await Promise.all(uploads)).filter(
        (imageUrl): imageUrl is string => imageUrl !== null,
      )
      if (uploadedImages.length > 0) {
        setImages((prev) => [...prev, ...uploadedImages])
      }

      if (failures.length > 0) {
        const message = getOrderImageUploadErrorMessage(failures[0])
        toast({
          title: t("repOrders.imageUploadError"),
          description:
            uploadedImages.length > 0
              ? `تم رفع ${uploadedImages.length} من ${files.length} صور فقط. ${message}`
              : message,
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("[v0] Rep order edit image upload error:", error)
      toast({
        title: t("repOrders.imageUploadError"),
        description: getOrderImageUploadErrorMessage(error),
        variant: "destructive",
      })
    } finally {
      setUploadingImages(false)
    }
  }

  const handleRemoveImage = (url: string) => {
    if (saving) return
    const path = getOrderImagePathFromUrl(url)
    if (path) {
      if (pendingUploadPathsRef.current.has(path)) {
        pendingUploadPathsRef.current.delete(path)
        void deleteUnusedOrderImages([path])
      } else if (persistedImagePathsRef.current.has(path)) {
        removedImagePathsRef.current.add(path)
      }
    }
    setImages((prev) => prev.filter((image) => image !== url))
  }

  const updateLineQuantity = (lineId: string, quantity: number) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line
        const text = setRepOrderItemQuantity(line.text, quantity)
        return { ...line, text, quantity: parseRepOrderItemQuantity(text) }
      }),
    )
  }

  const updateLineText = (lineId: string, text: string) => {
    setLines((prev) =>
      prev.map((line) =>
        line.id === lineId ? { ...line, text, quantity: parseRepOrderItemQuantity(text) } : line,
      ),
    )
  }

  const removeLine = (lineId: string) => {
    setLines((prev) => prev.filter((line) => line.id !== lineId))
  }

  const updateAddedQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) {
      setAddedItems((prev) => prev.filter((item) => item.productId !== productId))
      return
    }
    setAddedItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(9999, quantity) } : item,
      ),
    )
  }

  const updateAddedMixedQuantity = (productId: string, partIndex: number, quantity: number) => {
    setAddedItems((prev) =>
      prev.map((item) => {
        if (item.productId !== productId || !item.mixedQuantities) return item
        const mixedQuantities = item.mixedQuantities.map((part, index) =>
          index === partIndex ? { ...part, quantity: Math.min(9999, Math.max(0, quantity)) } : part,
        )
        const total = mixedQuantities.reduce((sum, part) => sum + part.quantity, 0)
        return { ...item, mixedQuantities, quantity: total }
      }),
    )
  }

  const removeAddedItem = (productId: string) => {
    setAddedItems((prev) => prev.filter((item) => item.productId !== productId))
  }

  const handleSave = async () => {
    if (saving || uploadingImages) return

    const itemTexts = [
      ...lines.map((line) => line.text.trim()).filter(Boolean),
      ...addedItems
        .filter((item) => item.quantity > 0)
        .map((item) => stripBullet(formatDraftReferenceLine(item, t))),
    ].filter(Boolean)

    const nextLines: RepOrderItemLine[] = itemTexts.map((text, index) => ({
      id: `saved-${index}`,
      text,
      quantity: parseRepOrderItemQuantity(text),
    }))

    const textOrder = buildRepOrderText(notes, nextLines, t("createOrderView.draftReferenceBlockTitle"))

    if (!textOrder && images.length === 0) {
      toast({ title: t("repOrders.emptyError"), variant: "destructive" })
      return
    }

    const originalImages = order.images ?? []
    const imagesChanged =
      images.length !== originalImages.length || images.some((image, index) => image !== originalImages[index])
    const updates: Parameters<typeof db.updateOwnPendingOrder>[2] = { text_order: textOrder }
    if (imagesChanged) updates.images = images

    setSaving(true)
    try {
      const updated = await db.updateOwnPendingOrder(order.id, ownerId, updates, editorName)
      if (!updated) {
        onLocked()
        return
      }
      const removedPaths = Array.from(removedImagePathsRef.current)
      removedImagePathsRef.current.clear()
      pendingUploadPathsRef.current.clear()
      if (removedPaths.length > 0) void deleteUnusedOrderImages(removedPaths)
      toast({ title: t("repOrders.saved") })
      onSaved(updated)
    } catch (error) {
      console.error("[v0] Error updating pending order:", error)
      toast({ title: t("repOrders.saveError"), variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="rep-order-notes">{t("repOrders.notes")}</Label>
        <Textarea
          id="rep-order-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={t("repOrders.notesPlaceholder")}
          className="min-h-[100px] resize-none"
          dir="rtl"
        />
      </div>

      <div className="space-y-2">
        <h4 className="font-semibold">{t("repOrders.items")}</h4>
        {lines.length === 0 && addedItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("repOrders.noItems")}</p>
        ) : (
          <ul className="space-y-2">
            {lines.map((line) => {
              const label = getRepOrderItemLabel(line.text) || line.text
              return (
                <li
                  key={line.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    {line.quantity !== null ? (
                      <p className="text-sm font-bold" dir="auto">
                        {label}
                      </p>
                    ) : (
                      <Input
                        value={line.text}
                        onChange={(event) => updateLineText(line.id, event.target.value)}
                        aria-label={t("repOrders.editLine")}
                        className="h-8 text-sm"
                        dir="auto"
                      />
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {line.quantity !== null && (
                      <QuantityStepper
                        value={line.quantity}
                        onChange={(next) => updateLineQuantity(line.id, next)}
                        decreaseLabel={`${t("repOrders.decrease")} ${label}`}
                        increaseLabel={`${t("repOrders.increase")} ${label}`}
                        inputLabel={`${t("repOrders.quantity")} ${label}`}
                        compact
                        variant="ghost"
                      />
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => removeLine(line.id)}
                      aria-label={`${t("repOrders.removeItem")} ${label}`}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              )
            })}
            {addedItems.map((item) => {
              const isMixed = Boolean(item.mixedQuantities?.length)
              const label = [item.name, item.variantLabel].filter(Boolean).join(" — ")
              const code = item.variantCode || item.code
              return (
                <li
                  key={`added-${item.productId}`}
                  className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/[0.04] px-3 py-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold" dir="auto">
                        {label}
                      </p>
                      {code && (
                        <p className="mt-1 text-xs font-semibold text-muted-foreground">
                          <span className="numeric rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold text-secondary-foreground">
                            {code}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {!isMixed && (
                        <QuantityStepper
                          value={item.quantity}
                          onChange={(next) => updateAddedQuantity(item.productId, next)}
                          decreaseLabel={`${t("repOrders.decrease")} ${item.name}`}
                          increaseLabel={`${t("repOrders.increase")} ${item.name}`}
                          inputLabel={`${t("repOrders.quantity")} ${item.name}`}
                          compact
                          variant="ghost"
                        />
                      )}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => removeAddedItem(item.productId)}
                        aria-label={`${t("repOrders.removeItem")} ${label}`}
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  {isMixed && item.mixedQuantities && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {item.mixedQuantities.map((part, index) => (
                        <label
                          key={`${part.code ?? part.label}-${index}`}
                          className="flex flex-col gap-1 rounded-lg border border-border/70 bg-secondary/40 px-2 py-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-1.5 sm:py-1"
                        >
                          <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-foreground">
                            <span className="truncate">{part.label}</span>
                            {part.code && (
                              <span
                                className="numeric shrink-0 font-mono text-[10px] font-bold text-primary"
                                dir="ltr"
                              >
                                {part.code}
                              </span>
                            )}
                          </span>
                          <QuantityInput
                            value={part.quantity}
                            onChange={(next) => updateAddedMixedQuantity(item.productId, index, next)}
                            min={0}
                            ariaLabel={`${t("repOrders.quantity")} ${part.label} ${part.code ?? item.name}`}
                            className="h-8 w-full px-1 text-center text-xs font-extrabold sm:h-7 sm:w-11"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
          <BookOpen className="ml-2 h-4 w-4" aria-hidden="true" />
          {t("repOrders.addItems")}
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold">{t("repOrders.images")}</h4>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFilesSelected}
            tabIndex={-1}
            aria-hidden="true"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddImages}
            disabled={uploadingImages || saving}
          >
            {uploadingImages ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="ml-2 h-4 w-4" aria-hidden="true" />
            )}
            {uploadingImages
              ? `${t("repOrders.uploadingImages")} (${uploadProgress.completed}/${uploadProgress.total})`
              : t("repOrders.addImages")}
          </Button>
        </div>
        {images.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("repOrders.noImages")}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {images.map((image) => (
              <li key={image} className="relative">
                <img
                  src={image}
                  alt={t("repOrders.imageAlt")}
                  loading="lazy"
                  className="h-24 w-full rounded-lg border border-border/70 object-cover"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="absolute left-1 top-1 h-7 w-7 rounded-full"
                  onClick={() => handleRemoveImage(image)}
                  disabled={saving}
                  aria-label={t("repOrders.removeImage")}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={saving || uploadingImages}
        >
          {t("button.cancel")}
        </Button>
        <Button type="button" className="flex-1" onClick={handleSave} disabled={saving || uploadingImages}>
          {saving ? (
            <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="ml-2 h-4 w-4" aria-hidden="true" />
          )}
          {saving ? t("repOrders.saving") : t("repOrders.saveChanges")}
        </Button>
      </div>

      <DraftReferencePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selected={addedItems}
        onChange={setAddedItems}
      />
    </div>
  )
}
