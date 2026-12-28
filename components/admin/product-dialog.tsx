"use client"

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { AlertCircle, ImageIcon, Loader2, Upload } from "lucide-react"
import { db, type Product, type ProductGroup } from "@/lib/database"
import {
  buildOrderImagePath,
  createOrderImageKey,
  deleteOrderImageByPath,
  getOrderImagePathFromUrl,
  getOrderImageUploadErrorMessage,
  uploadOrderImage,
} from "@/lib/order-image-upload"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface ProductDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: ProductGroup[]
  editingProduct: Product | null
  onSaved: () => Promise<void> | void
}

interface ProductFormState {
  name: string
  code: string
  price: string
  unit: string
  group_id: string
  image_url: string
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  code: "",
  price: "",
  unit: "",
  group_id: "",
  image_url: "",
}

const IMAGE_URL_PATTERN = /^data:image\/(png|jpe?g|webp|gif);base64,/i

function validateImageUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("/") || trimmed.startsWith("./")) return trimmed
  if (IMAGE_URL_PATTERN.test(trimmed)) return trimmed

  try {
    const url = new URL(trimmed)
    if (url.protocol === "http:" || url.protocol === "https:") return url.toString()
  } catch {
    // Fall through to the validation error below.
  }

  throw new Error("رابط الصورة غير صالح. استخدم رابطاً يبدأ بـ https:// أو ارفع صورة من الجهاز.")
}

function formatSaveError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "")
  if (/image_url/i.test(message) && /(column|schema cache|could not find)/i.test(message)) {
    return "حقل الصورة غير مفعّل في قاعدة البيانات بعد. شغّل الملف scripts/13-add-product-image.sql مرة واحدة في Supabase ثم أعد المحاولة."
  }
  return "حدث خطأ أثناء حفظ الصنف: " + (message || "خطأ غير معروف")
}

export function ProductDialog({ open, onOpenChange, groups, editingProduct, onSaved }: ProductDialogProps) {
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState("")
  const [imagePreviewError, setImagePreviewError] = useState(false)
  const [isProcessingImage, setIsProcessingImage] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadKeyRef = useRef("")

  useEffect(() => {
    if (!open) return

    uploadKeyRef.current = editingProduct ? `product-${editingProduct.id}` : createOrderImageKey("product")
    setForm(
      editingProduct
        ? {
            name: editingProduct.name,
            code: editingProduct.code || "",
            price: editingProduct.price.toString(),
            unit: editingProduct.unit || "",
            group_id: editingProduct.group_id,
            image_url: editingProduct.image_url || "",
          }
        : EMPTY_FORM,
    )
    setFormError("")
    setImagePreviewError(false)
    setIsProcessingImage(false)
  }, [open, editingProduct])

  useEffect(() => {
    setImagePreviewError(false)
  }, [form.image_url])

  const isUploadedImage = Boolean(getOrderImagePathFromUrl(form.image_url))
  const hasImage = Boolean(form.image_url.trim())

  const updateField = <K extends keyof ProductFormState>(field: K, value: ProductFormState[K]) => {
    setForm((previous) => ({ ...previous, [field]: value }))
  }

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      setFormError("يرجى اختيار ملف صورة صالح.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("حجم الصورة يجب أن يكون أقل من 5 ميجابايت.")
      return
    }

    setFormError("")
    setIsProcessingImage(true)
    try {
      if (!uploadKeyRef.current) {
        uploadKeyRef.current = editingProduct ? `product-${editingProduct.id}` : createOrderImageKey("product")
      }
      const path = buildOrderImagePath("catalog/products", uploadKeyRef.current)
      const imageUrl = await uploadOrderImage(file, path)
      updateField("image_url", imageUrl)
    } catch (error) {
      console.error("[v0] Error uploading product image:", error)
      setFormError(getOrderImageUploadErrorMessage(error))
    } finally {
      setIsProcessingImage(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving || isProcessingImage) return

    setFormError("")
    const name = form.name.trim()
    if (!form.group_id) {
      setFormError("الرجاء اختيار المجموعة أولاً.")
      return
    }
    if (!name) {
      setFormError("اسم الصنف مطلوب.")
      return
    }

    const price = form.price.trim() === "" ? 0 : Number.parseFloat(form.price)
    if (!Number.isFinite(price) || price < 0) {
      setFormError("أدخل سعراً صحيحاً.")
      return
    }

    let imageUrl: string | null
    try {
      imageUrl = validateImageUrl(form.image_url)
    } catch (error) {
      setFormError((error as Error).message)
      return
    }

    const basePayload: Partial<Product> = {
      group_id: form.group_id,
      name,
      code: form.code.trim(),
      price,
      unit: form.unit.trim(),
    }

    setIsSaving(true)
    try {
      if (editingProduct) {
        const updates: Partial<Product> = { ...basePayload }
        if (imageUrl) {
          updates.image_url = imageUrl
        } else if (editingProduct.image_url) {
          updates.image_url = null
        }
        await db.updateProduct(editingProduct.id, updates)
        if (editingProduct.image_url && editingProduct.image_url !== (imageUrl ?? "")) {
          const previousPath = getOrderImagePathFromUrl(editingProduct.image_url)
          const nextPath = getOrderImagePathFromUrl(imageUrl ?? "")
          if (previousPath && previousPath !== nextPath) {
            await deleteOrderImageByPath(previousPath)
          }
        }
        await onSaved()
        onOpenChange(false)
        alert("تم تعديل الصنف بنجاح!")
      } else {
        const payload: Partial<Product> = { ...basePayload }
        if (imageUrl) payload.image_url = imageUrl
        await db.addProduct(payload)
        await onSaved()
        onOpenChange(false)
        alert("تم إضافة الصنف بنجاح!")
      }
    } catch (error) {
      console.error("[v0] Error saving product:", error)
      setFormError(formatSaveError(error))
    } finally {
      setIsSaving(false)
    }
  }

  const isBusy = isSaving || isProcessingImage

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isBusy && onOpenChange(nextOpen)}>
      <DialogContent className="max-h-[92vh] gap-4 p-5 sm:max-w-lg sm:p-6">
        <DialogHeader className="gap-1">
          <DialogTitle>{editingProduct ? "تعديل الصنف" : "إضافة صنف جديد"}</DialogTitle>
          <DialogDescription>
            {editingProduct ? "عدّل بيانات الصنف ثم احفظ التعديلات." : "أدخل بيانات الصنف الجديد."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="product_group">المجموعة</Label>
            <Select value={form.group_id} onValueChange={(value) => updateField("group_id", value)}>
              <SelectTrigger id="product_group" className="w-full">
                <SelectValue placeholder="اختر المجموعة" />
              </SelectTrigger>
              <SelectContent>
                {groups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product_name">اسم الصنف</Label>
            <Input
              id="product_name"
              placeholder="مثال: أسبرين 100 ملغ"
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              required
              className="text-right"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product_code">الكود</Label>
            <Input
              id="product_code"
              placeholder="مثال: ASP-100"
              value={form.code}
              onChange={(event) => updateField("code", event.target.value)}
              className="text-right"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="product_price">السعر (DL)</Label>
              <Input
                id="product_price"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.price}
                onChange={(event) => updateField("price", event.target.value)}
                className="numeric text-right"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product_unit">الوحدة</Label>
              <Input
                id="product_unit"
                placeholder="علبة، قطعة..."
                value={form.unit}
                onChange={(event) => updateField("unit", event.target.value)}
                className="text-right"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="product_image_url">صورة المنتج (اختياري)</Label>
              {hasImage && (
                <button
                  type="button"
                  onClick={() => updateField("image_url", "")}
                  disabled={isBusy}
                  className="text-xs font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-50"
                >
                  إزالة الصورة
                </button>
              )}
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-muted/40">
              {hasImage ? (
                <img
                  src={form.image_url}
                  alt="معاينة صورة المنتج"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImagePreviewError(true)}
                  className="h-24 w-full bg-muted object-contain"
                />
              ) : (
                <div className="flex h-20 items-center justify-center gap-2 text-xs text-muted-foreground">
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  لا توجد صورة لهذا الصنف
                </div>
              )}
            </div>
            {hasImage && imagePreviewError && (
              <p role="alert" className="text-xs text-destructive">
                تعذر تحميل الصورة من الرابط. تحقق من الرابط أو ارفع صورة من الجهاز.
              </p>
            )}

            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Input
                id="product_image_url"
                type="text"
                inputMode="url"
                dir="ltr"
                placeholder={
                  isUploadedImage ? "تم رفع الصورة إلى التخزين — الصق رابطاً لاستبدالها" : "https://example.com/image.jpg"
                }
                value={isUploadedImage ? "" : form.image_url}
                onChange={(event) => updateField("image_url", event.target.value)}
                disabled={isBusy}
                className="text-left"
              />
              <input
                ref={fileInputRef}
                id="product_image_file"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                disabled={isBusy}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                className="h-9"
              >
                {isProcessingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden="true" />
                )}
                {isProcessingImage ? "جاري رفع الصورة" : "رفع صورة"}
              </Button>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              الصق رابط صورة، أو ارفع صورة خفيفة تُضغط تلقائياً. اترك الحقل فارغاً للأصناف التي بلا صورة.
            </p>
          </div>

          {formError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-xs leading-relaxed text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          )}

          <Button type="submit" disabled={isBusy} className="w-full shadow-[0_0_0_2px_oklch(0.7_0.15_60)]">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? "جاري الحفظ..." : editingProduct ? "حفظ التعديلات" : "إضافة الصنف"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
