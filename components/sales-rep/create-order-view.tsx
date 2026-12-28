"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { useAuth } from "@/lib/auth-context"
import { db, type Customer } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Send, RefreshCw, Camera, Upload, Save, Trash2, Loader2, Check, Phone, MapPin, BookOpen, X } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { useLanguage } from "@/lib/language-context"
import { compressImage, compressImages, getFileSizeInfo } from "@/lib/image-compressor"
import { CustomerSearch } from "@/components/customer-search"
import { CustomerQuickStats } from "@/components/sales-rep/customer-quick-stats"
import {
  DraftReferencePicker,
  formatDraftReferenceLine,
  parseMultiCodes,
  type DraftReferenceItem,
} from "@/components/sales-rep/draft-reference-picker"
import { QuantityInput, QuantityStepper } from "@/components/sales-rep/quantity-stepper"

export function CreateOrderView() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const [selectedCustomerId, setSelectedCustomerId] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [attachedImages, setAttachedImages] = useState<string[]>([])
  const [textOrder, setTextOrder] = useState("")
  const [draftItems, setDraftItems] = useState<DraftReferenceItem[]>([])
  const [draftPickerOpen, setDraftPickerOpen] = useState(false)
  const [compressing, setCompressing] = useState(false)
  const [compressionProgress, setCompressionProgress] = useState({ completed: 0, total: 0 })

  // Use SWR for caching customers data efficiently
  const { 
    data: customers = [], 
    isLoading: customersLoading,
    mutate: refreshCustomers
  } = useSWR(
    user?.id ? `customers-${user.id}` : null,
    async () => {
      const allCustomers = await db.getCustomers()
      return allCustomers.filter((c) => c.sales_rep_id === user?.id) || []
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000, // Cache for 30 seconds
      keepPreviousData: true,
    }
  )

  // Fetch all orders once (cached)
  const { data: orders = [] } = useSWR(
    user?.id ? "all-orders" : null,
    async () => {
      return await db.getOrders() || []
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 60 seconds
    }
  )

  // Pre-select customer and/or open the draft catalog when sent from the customers list
  useEffect(() => {
    const preSelectedId = sessionStorage.getItem("selectedCustomerId")
    if (preSelectedId) {
      setSelectedCustomerId(preSelectedId)
      sessionStorage.removeItem("selectedCustomerId")
    }
    if (sessionStorage.getItem("openDraftCatalog")) {
      sessionStorage.removeItem("openDraftCatalog")
      setDraftPickerOpen(true)
    }
  }, [])

  const handleCameraCapture = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.setAttribute("capture", "environment")
    input.onchange = async (e: any) => {
      const file = e.target?.files?.[0]
      if (file) {
        setCompressing(true)
        setCompressionProgress({ completed: 0, total: 1 })
        try {
          const compressed = await compressImage(file, {
            maxWidthOrHeight: 1080,
            maxSizeKB: 500,
            quality: 0.8,
          })
          setAttachedImages((prev) => [...prev, compressed])
          setCompressionProgress({ completed: 1, total: 1 })
        } catch (error) {
          console.error("Compression error:", error)
          alert("فشل ضغط الصورة")
        } finally {
          setCompressing(false)
        }
      }
    }
    input.click()
  }

  const handleImageUpload = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.multiple = true
    input.onchange = async (e: any) => {
      const files = Array.from(e.target?.files || []) as File[]
      if (files.length === 0) return

      setCompressing(true)
      setCompressionProgress({ completed: 0, total: files.length })

      try {
        const compressedImages = await compressImages(
          files,
          {
            maxWidthOrHeight: 1080,
            maxSizeKB: 500,
            quality: 0.8,
          },
          (completed, total) => {
            setCompressionProgress({ completed, total })
          }
        )
        
        // Only update state once with all compressed images
        if (compressedImages.length > 0) {
          setAttachedImages((prev) => [...prev, ...compressedImages])
        }
        
        if (compressedImages.length < files.length) {
          alert(`تم ضغط ${compressedImages.length} من ${files.length} صور فقط. بعض الصور قد تكون غير صحيحة`)
        }
      } catch (error) {
        console.error("Compression error:", error)
        alert("فشل ضغط بعض الصور")
      } finally {
        setCompressing(false)
      }
    }
    input.click()
  }

  const removeImage = (index: number) => {
    setAttachedImages(attachedImages.filter((_, i) => i !== index))
  }

  const updateDraftQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) {
      setDraftItems((prev) => prev.filter((item) => item.productId !== productId))
      return
    }
    setDraftItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(9999, quantity) } : item,
      ),
    )
  }

  const removeDraftItem = (productId: string) => {
    setDraftItems((prev) => prev.filter((item) => item.productId !== productId))
  }

  const updateMixedDraftQuantity = (productId: string, partIndex: number, quantity: number) => {
    setDraftItems((prev) =>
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

  const hasDraftItems = draftItems.some((item) => item.quantity > 0)

  // Draft selections are attached to the order as a readable reference only;
  // pricing, final sale, and printing stay in the admin orders management screen.
  const buildOrderText = () => {
    const parts: string[] = []
    const note = textOrder.trim()
    if (note) parts.push(note)
    if (hasDraftItems) {
      const lines = draftItems
        .filter((item) => item.quantity > 0)
        .map((item) => formatDraftReferenceLine(item, t))
      parts.push([t("createOrderView.draftReferenceBlockTitle"), ...lines].join("\n"))
    }
    return parts.join("\n\n")
  }

  const resetOrderForm = () => {
    setSelectedCustomerId("")
    setAttachedImages([])
    setTextOrder("")
    setDraftItems([])
  }

  const handleSaveDraft = async () => {
    if (!selectedCustomerId && attachedImages.length === 0 && !textOrder.trim() && !hasDraftItems) {
      alert("الرجاء اختيار العميل أو إضافة صور أو كتابة نص الطلبية أو اختيار أصناف من الدرافت")
      return
    }

    try {
      const customer = customers.find((c) => c.id === selectedCustomerId)
      await db.addOrder({
        sales_rep_id: user!.id,
        customer_id: selectedCustomerId || "",
        customer_name: customer?.name || "",
        status: "draft",
        total: 0,
        text_order: buildOrderText() || undefined,
        images: attachedImages,
      })

      resetOrderForm()
      alert("تم حفظ الطلبية كمسودة")
    } catch (error) {
      console.error("Error saving draft:", error)
      alert("حدث خطأ أثناء حفظ المسودة")
    }
  }

  const handleSendToManager = async () => {
    if (attachedImages.length === 0 && !textOrder.trim() && !hasDraftItems) {
      alert("⚠️ الرجاء إضافة صور أو كتابة نص الطلبية أو اختيار أصناف من الدرافت")
      return
    }

    if (!selectedCustomerId) {
      alert("⚠️ الرجاء اختيار العميل")
      return
    }

    setSubmitting(true)
    try {
      const customer = customers.find((c) => c.id === selectedCustomerId)
      const newOrder = await db.addOrder({
        sales_rep_id: user!.id,
        customer_id: selectedCustomerId,
        customer_name: customer?.name || "طلبية",
        status: "pending",
        total: 0,
        text_order: buildOrderText() || undefined,
        images: attachedImages,
      })

      const users = await db.getUsers()
      const admins = users.filter((u) => u.role === "admin")

      for (const admin of admins) {
        await db.addNotification({
          user_id: admin.id,
          message: `طلبية جديدة من ${user?.full_name || user?.username}${customer?.name ? ` للعميل ${customer.name}` : ""}`,
          type: "order_submitted",
          is_read: false,
          related_order_id: newOrder.id,
        })
      }

      resetOrderForm()
      alert('✅ تم إرسال الطلبية بنجاح\n\n📋 يمكنك متابعة حالتها من صفحة "طلبياتي"')
    } catch (error) {
      console.error("Error sending order:", error)
      alert("❌ حدث خطأ أثناء إرسال الطلبية")
    } finally {
      setSubmitting(false)
    }
  }

  if (customersLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="mt-2 text-sm text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">{t("createOrderView.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("createOrderView.description")}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refreshCustomers()} disabled={customersLoading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${customersLoading ? "animate-spin" : ""}`} />
          {t("createOrderView.refresh")}
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="space-y-3">
            <Label>{t("createOrderView.selectCustomer")}</Label>
            {customers.length === 0 ? (
              <p className="text-sm text-destructive">{t("createOrderView.noCustomers")}</p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <CustomerSearch
                    customers={customers}
                    onSelectCustomer={(customer) => setSelectedCustomerId(customer.id)}
                    placeholder={t("createOrderView.selectCustomerPlaceholder")}
                  />
                </div>

                {selectedCustomerId && (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-green-600 rounded-lg shadow-sm">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <Check className="h-5 w-5 text-green-600 flex-shrink-0" />
                            <div>
                              <p className="text-sm font-bold text-green-900">
                                {customers.find((c) => c.id === selectedCustomerId)?.name}
                              </p>
                              <p className="text-xs text-green-700 mt-1">تم اختيار العميل</p>
                            </div>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedCustomerId("")}
                          className="text-green-700 hover:text-green-900 hover:bg-green-200"
                        >
                          تغيير
                        </Button>
                      </div>

                      <div className="mt-2 ml-7 space-y-1 text-xs text-green-700">
                        {customers.find((c) => c.id === selectedCustomerId)?.phone && (
                          <p className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {customers.find((c) => c.id === selectedCustomerId)?.phone}
                          </p>
                        )}
                        {customers.find((c) => c.id === selectedCustomerId)?.address && (
                          <p className="flex items-start gap-1">
                            <MapPin className="h-3 w-3 mt-0.5 flex-shrink-0" />
                            <span>{customers.find((c) => c.id === selectedCustomerId)?.address}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <CustomerQuickStats
                      customer={customers.find((c) => c.id === selectedCustomerId)!}
                      orders={orders}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-primary/20 bg-primary/[0.03]">
        <CardContent className="space-y-3 p-4">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <Label className="block">{t("createOrderView.draftReference")}</Label>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {t("createOrderView.draftReferenceDescription")}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full bg-card"
            onClick={() => setDraftPickerOpen(true)}
          >
            <BookOpen className="ml-2 h-4 w-4" aria-hidden="true" />
            {draftItems.length > 0 ? t("createOrderView.changeDraft") : t("createOrderView.selectDraft")}
            {draftItems.length > 0 && (
              <span className="numeric mr-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                {draftItems.length}
              </span>
            )}
          </Button>

          {draftItems.length > 0 ? (
            <ul className="space-y-2">
              {draftItems.map((item) => {
                const isMixed = Boolean(item.mixedQuantities?.length)
                return (
                  <li
                    key={item.productId}
                    className="flex flex-col gap-2 rounded-xl border border-border/70 bg-card px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-card-foreground" dir="auto">
                          {item.name}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                          {!isMixed && item.code && (
                            <span className="numeric rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold text-secondary-foreground">
                              {item.variantCode || item.code}
                            </span>
                          )}
                          {isMixed ? (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                              {t("draftPicker.brushMixed")}
                            </span>
                          ) : item.variantLabel ? (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                              {item.variantLabel}
                            </span>
                          ) : parseMultiCodes(item.code).length >= 2 ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              {t("draftPicker.typeUnspecified")}
                            </span>
                          ) : null}
                          <span className="numeric font-bold">× {item.quantity}</span>
                          {item.unit && <span className="truncate">- {item.unit}</span>}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {!isMixed && (
                          <QuantityStepper
                            value={item.quantity}
                            onChange={(next) => updateDraftQuantity(item.productId, next)}
                            decreaseLabel={`${t("draftPicker.decrease")} ${item.name}`}
                            increaseLabel={`${t("draftPicker.increase")} ${item.name}`}
                            inputLabel={`${t("draftPicker.quantity")} ${item.name}`}
                            compact
                            variant="ghost"
                          />
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => removeDraftItem(item.productId)}
                          aria-label={`${t("draftPicker.removeItem")} ${item.name}`}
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
                                <span className="numeric shrink-0 font-mono text-[10px] font-bold text-primary" dir="ltr">
                                  {part.code}
                                </span>
                              )}
                            </span>
                            <QuantityInput
                              value={part.quantity}
                              onChange={(next) => updateMixedDraftQuantity(item.productId, index, next)}
                              min={0}
                              ariaLabel={`${t("draftPicker.quantity")} ${part.label} ${part.code ?? item.name}`}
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
          ) : (
            <p className="text-xs text-muted-foreground">{t("createOrderView.noDraftSelected")}</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-green-200 bg-green-50/30">
        <CardContent className="p-4">
          <Label className="mb-3 block">{t("createOrderView.writeOrderText")}</Label>
          <Textarea
            value={textOrder}
            onChange={(e) => setTextOrder(e.target.value)}
            placeholder={t("createOrderView.writeOrderTextPlaceholder")}
            className="min-h-[120px] resize-none bg-white"
            dir="rtl"
          />
        </CardContent>
      </Card>

      <Card className="border-yellow-200 bg-yellow-50/30">
        <CardContent className="p-4">
          <Label className="mb-3 block">{t("createOrderView.attachImages")}</Label>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1 bg-white" onClick={handleCameraCapture} disabled={compressing}>
              {compressing ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Camera className="ml-2 h-4 w-4" />}
              {t("createOrderView.captureImage")}
            </Button>
            <Button type="button" variant="outline" className="flex-1 bg-white" onClick={handleImageUpload} disabled={compressing}>
              {compressing ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Upload className="ml-2 h-4 w-4" />}
              {t("createOrderView.selectFromGallery")}
            </Button>
          </div>

          {attachedImages.length > 0 && (
            <div className="grid grid-cols-3 gap-3 mt-3">
              {attachedImages.map((img, index) => (
                <div key={index} className="relative">
                  <img src={img} alt="preview" className="h-24 w-full rounded-lg object-cover border-2 border-yellow-200" />
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    className="absolute left-1 top-1 h-6 w-6 rounded-full"
                    onClick={() => removeImage(index)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button onClick={handleSaveDraft} variant="outline" className="flex-1" disabled={submitting}>
          <Save className="ml-2 h-4 w-4" />
          {t("createOrderView.saveDraft")}
        </Button>
        <Button onClick={handleSendToManager} className="flex-1" disabled={submitting}>
          <Send className="ml-2 h-4 w-4" />
          {submitting ? t("createOrderView.sending") : t("createOrderView.sendToManager")}
        </Button>
      </div>

      <DraftReferencePicker
        open={draftPickerOpen}
        onOpenChange={setDraftPickerOpen}
        selected={draftItems}
        onChange={setDraftItems}
      />
    </div>
  )
}
