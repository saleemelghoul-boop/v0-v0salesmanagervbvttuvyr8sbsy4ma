"use client"

import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { useAuth } from "@/lib/auth-context"
import { db, type Customer, type Order, type OrderLineItem } from "@/lib/database"
import { formatDl, getIndicativeTotal, parseCenterOrderItems } from "@/lib/dental-center"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Send, RefreshCw, Camera, Upload, Save, Trash2, Loader2, Check, Phone, MapPin, BookOpen, X, Building2 } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { useLanguage } from "@/lib/language-context"
import {
  buildOrderImagePath,
  createOrderImageKey,
  deleteUnusedOrderImages,
  getOrderImagePathFromUrl,
  getOrderImageUploadErrorMessage,
  uploadOrderImage,
} from "@/lib/order-image-upload"
import { CustomerSearch } from "@/components/customer-search"
import { CustomerQuickStats } from "@/components/sales-rep/customer-quick-stats"
import { CenterInvoiceSummary } from "@/components/dental-center/center-invoice-summary"
import {
  DraftReferencePicker,
  formatDraftReferenceLine,
  parseMultiCodes,
  type DraftReferenceItem,
} from "@/components/sales-rep/draft-reference-picker"
import { QuantityInput, QuantityStepper } from "@/components/sales-rep/quantity-stepper"
import { toast } from "sonner"

interface CreateOrderViewProps {
  variant?: "sales_rep" | "dental_center"
  editingOrder?: Order | null
  onDone?: () => void
  onSubmitted?: (order: Order) => void
}

export function CreateOrderView({
  variant = "sales_rep",
  editingOrder = null,
  onDone,
  onSubmitted,
}: CreateOrderViewProps = {}) {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const isCenter = variant === "dental_center"
  const centerName = user?.full_name || user?.username || ""
  const [selectedCustomerId, setSelectedCustomerId] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [attachedImages, setAttachedImages] = useState<string[]>(() => editingOrder?.images ?? [])
  const [textOrder, setTextOrder] = useState(() => editingOrder?.notes ?? "")
  const [draftItems, setDraftItems] = useState<DraftReferenceItem[]>(() =>
    isCenter ? (parseCenterOrderItems(editingOrder?.items) as DraftReferenceItem[]) : [],
  )
  const [draftPickerOpen, setDraftPickerOpen] = useState(false)
  const [compressing, setCompressing] = useState(false)
  const [compressionProgress, setCompressionProgress] = useState({ completed: 0, total: 0 })
  const uploadScopeRef = useRef(editingOrder?.id ? `order-${editingOrder.id}` : createOrderImageKey("order"))
  const removedImagePathsRef = useRef<Set<string>>(new Set())
  const reusableImagePathsRef = useRef<string[]>([])
  const persistedImagePathsRef = useRef<Set<string>>(
    new Set(
      (editingOrder?.images ?? [])
        .map((image) => getOrderImagePathFromUrl(image))
        .filter((path): path is string => Boolean(path)),
    ),
  )
  const [summary, setSummary] = useState<{ items: OrderLineItem[]; total: number; note?: string } | null>(null)

  // Use SWR for caching customers data efficiently
  const { 
    data: customers = [], 
    isLoading: customersLoading,
    mutate: refreshCustomers
  } = useSWR(
    !isCenter && user?.id ? `customers-${user.id}` : null,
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

  // Fetch only this rep's rep-source orders for customer order stats
  const { data: orders = [] } = useSWR(
    !isCenter && user?.id ? `rep-orders-stats-${user.id}` : null,
    async () => {
      return (await db.getOrders({ salesRepId: user!.id, source: "rep" })) || []
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 60 seconds
    }
  )

  // Pre-select customer and/or open the draft catalog when sent from the customers list
  useEffect(() => {
    if (isCenter) return
    const preSelectedId = sessionStorage.getItem("selectedCustomerId")
    if (preSelectedId) {
      setSelectedCustomerId(preSelectedId)
      sessionStorage.removeItem("selectedCustomerId")
    }
    if (sessionStorage.getItem("openDraftCatalog")) {
      sessionStorage.removeItem("openDraftCatalog")
      setDraftPickerOpen(true)
    }
  }, [isCenter])

  const getUploadFolder = () => `orders/${user?.id || "unknown"}/${uploadScopeRef.current}`

  const takeNextUploadPath = () => {
    const reusablePath = reusableImagePathsRef.current.shift()
    if (reusablePath) {
      removedImagePathsRef.current.delete(reusablePath)
      return reusablePath
    }
    return buildOrderImagePath(getUploadFolder(), createOrderImageKey("image"))
  }

  const uploadImageToPath = async (file: File, path: string) => {
    try {
      return await uploadOrderImage(file, path)
    } catch (error) {
      // Put the path back so a retry can reuse it and cleanup still removes the
      // object that was previously at this path.
      if (!reusableImagePathsRef.current.includes(path)) {
        reusableImagePathsRef.current.unshift(path)
      }
      removedImagePathsRef.current.add(path)
      throw error
    }
  }

  const handleCameraCapture = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.setAttribute("capture", "environment")
    input.onchange = async (e: any) => {
      const file = e.target?.files?.[0]
      if (!file) return

      setCompressing(true)
      setCompressionProgress({ completed: 0, total: 1 })
      try {
        const path = takeNextUploadPath()
        const imageUrl = await uploadImageToPath(file, path)
        setAttachedImages((prev) => [...prev, imageUrl])
        setCompressionProgress({ completed: 1, total: 1 })
      } catch (error) {
        console.error("[v0] Camera image upload error:", error)
        toast.error(getOrderImageUploadErrorMessage(error))
      } finally {
        setCompressing(false)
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
      let completed = 0
      const failures: unknown[] = []

      try {
        const uploads = files.map(async (file) => {
          const path = takeNextUploadPath()
          try {
            return await uploadImageToPath(file, path)
          } catch (error) {
            console.error("[v0] Gallery image upload error:", error)
            failures.push(error)
            return null
          } finally {
            completed += 1
            setCompressionProgress({ completed, total: files.length })
          }
        })

        const uploadedImages = (await Promise.all(uploads)).filter(
          (imageUrl): imageUrl is string => imageUrl !== null,
        )

        if (uploadedImages.length > 0) {
          setAttachedImages((prev) => [...prev, ...uploadedImages])
        }

        if (failures.length > 0) {
          const message = getOrderImageUploadErrorMessage(failures[0])
          toast.error(
            uploadedImages.length > 0
              ? `تم رفع ${uploadedImages.length} من ${files.length} صور فقط. ${message}`
              : message,
          )
        }
      } catch (error) {
        console.error("[v0] Gallery image upload error:", error)
        toast.error(getOrderImageUploadErrorMessage(error))
      } finally {
        setCompressing(false)
      }
    }
    input.click()
  }

  const removeImage = (index: number) => {
    const removedPath = getOrderImagePathFromUrl(attachedImages[index])
    if (removedPath) {
      if (persistedImagePathsRef.current.has(removedPath)) {
        removedImagePathsRef.current.add(removedPath)
        if (!reusableImagePathsRef.current.includes(removedPath)) {
          reusableImagePathsRef.current.push(removedPath)
        }
      } else {
        // Uploaded in this form and never saved, so the object is unreferenced
        // and can be removed from storage right away.
        reusableImagePathsRef.current = reusableImagePathsRef.current.filter((path) => path !== removedPath)
        void deleteUnusedOrderImages([removedPath])
      }
    }
    setAttachedImages((prev) => prev.filter((_, i) => i !== index))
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
  const indicativeItems: OrderLineItem[] = isCenter ? draftItems.filter((item) => item.quantity > 0) : []
  const indicativeTotal = getIndicativeTotal(indicativeItems)

  // Draft selections are attached to the order as a readable reference only;
  // pricing, final sale, and printing stay in the admin orders management screen.
  const buildOrderText = () => {
    const parts: string[] = []
    const note = textOrder.trim()
    if (note) parts.push(note)
    if (hasDraftItems) {
      const lines = draftItems
        .filter((item) => item.quantity > 0)
        .map((item) => formatDraftReferenceLine(item, t, isCenter ? { includePrice: true } : undefined))
      parts.push([t("createOrderView.draftReferenceBlockTitle"), ...lines].join("\n"))
    }
    return parts.join("\n\n")
  }

  const buildCenterOrderPayload = (status: "draft" | "pending", customerId: string): Partial<Order> => ({
    sales_rep_id: user!.id,
    customer_id: customerId,
    customer_name: centerName || "مركز أسنان",
    order_source: "dental_center",
    status,
    total: 0,
    total_price: indicativeTotal,
    items: indicativeItems,
    notes: textOrder.trim() || undefined,
    text_order: buildOrderText() || undefined,
    images: attachedImages,
  })

  const cleanupRemovedImages = () => {
    const paths = Array.from(removedImagePathsRef.current)
    removedImagePathsRef.current.clear()
    reusableImagePathsRef.current = []
    if (paths.length > 0) {
      void deleteUnusedOrderImages(paths)
    }
  }

  const resetOrderForm = () => {
    cleanupRemovedImages()
    setSelectedCustomerId("")
    setAttachedImages([])
    setTextOrder("")
    setDraftItems([])
  }

  const handleSaveDraft = async () => {
    if (isCenter) {
      if (submitting) return
      if (attachedImages.length === 0 && !textOrder.trim() && !hasDraftItems) {
        alert("الرجاء إضافة صور أو كتابة نص الطلبية أو اختيار أصناف من الدرافت")
        return
      }

      setSubmitting(true)
      try {
        const customerId = await db.ensureCenterCustomer(user!)
        const payload = buildCenterOrderPayload("draft", customerId)
        if (editingOrder) {
          const updated = await db.updateOwnDraftOrder(editingOrder.id, user!.id, payload)
          if (!updated) throw new Error(t("center.draftNotEditable"))
          toast.success(t("center.saveDraftUpdateSuccess"))
          resetOrderForm()
          onDone?.()
        } else {
          const savedOrder = await db.addOrder(payload)
          resetOrderForm()
          toast.success(t("center.saveDraftSuccess"))
          onSubmitted?.(savedOrder)
        }
      } catch (error) {
        console.error("[v0] Error saving center draft:", error)
        toast.error(error instanceof Error && error.message ? error.message : t("center.saveOrderError"))
      } finally {
        setSubmitting(false)
      }
      return
    }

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
        order_source: "rep",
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
    if (isCenter) {
      if (submitting) return
      if (attachedImages.length === 0 && !textOrder.trim() && !hasDraftItems) {
        alert("الرجاء إضافة صور أو كتابة نص الطلبية أو اختيار أصناف من الدرافت")
        return
      }

      setSubmitting(true)
      try {
        const customerId = await db.ensureCenterCustomer(user!)
        const payload = buildCenterOrderPayload("pending", customerId)
        let savedOrder: Order | null

        if (editingOrder) {
          savedOrder = await db.updateOwnDraftOrder(editingOrder.id, user!.id, payload)
          if (!savedOrder) throw new Error(t("center.draftNotEditable"))
        } else {
          savedOrder = await db.addOrder(payload)
        }
        if (!savedOrder) throw new Error(t("center.sendError"))

        await db.notifyAdminsForCenterOrder(savedOrder.id, centerName)
        setSummary({
          items: indicativeItems,
          total: indicativeTotal,
          note: payload.notes ?? undefined,
        })
        resetOrderForm()
        onSubmitted?.(savedOrder)
      } catch (error) {
        console.error("[v0] Error sending center order:", error)
        toast.error(error instanceof Error && error.message ? error.message : t("center.sendError"))
      } finally {
        setSubmitting(false)
      }
      return
    }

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
        order_source: "rep",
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

  if (!isCenter && customersLoading) {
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
          <h2 className="text-xl font-semibold">
            {isCenter
              ? editingOrder
                ? t("center.editOrder")
                : t("center.newOrder")
              : t("createOrderView.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isCenter ? t("center.createOrderDescription") : t("createOrderView.description")}
          </p>
        </div>
        {!isCenter && (
          <Button size="sm" variant="outline" onClick={() => refreshCustomers()} disabled={customersLoading}>
            <RefreshCw className={`ml-2 h-4 w-4 ${customersLoading ? "animate-spin" : ""}`} />
            {t("createOrderView.refresh")}
          </Button>
        )}
      </div>

      {isCenter && (
        <Card className="border-primary/20 bg-primary/[0.03]">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Building2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted-foreground">{t("center.requestingCenter")}</p>
              <p className="truncate text-sm font-bold text-foreground">{centerName}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {!isCenter && (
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
      )}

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
                          {typeof item.price === "number" && Number.isFinite(item.price) && (
                            <span className="w-full text-start">
                              <span className="numeric font-bold text-primary" dir="ltr">
                                {formatDl(item.price)} × {item.quantity} = {formatDl(item.price * item.quantity)}
                              </span>
                            </span>
                          )}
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

          {isCenter && hasDraftItems && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] px-3 py-2 text-sm font-bold">
              <span>{t("center.indicativeTotal")}</span>
              <span className="numeric text-primary" dir="ltr">
                {formatDl(indicativeTotal)}
              </span>
            </div>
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

      {isCenter && (
        <Dialog
          open={Boolean(summary)}
          onOpenChange={(open) => {
            if (!open) {
              setSummary(null)
              onDone?.()
            }
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" dir="rtl">
            <DialogHeader>
              <DialogTitle>{t("center.orderDetails")}</DialogTitle>
            </DialogHeader>
            {summary && (
              <div className="space-y-4">
                <CenterInvoiceSummary centerName={centerName} items={summary.items} total={summary.total} />
                {summary.note && (
                  <div className="rounded-xl border border-border bg-secondary/40 p-3">
                    <p className="mb-1 text-xs font-bold text-muted-foreground">{t("center.orderNote")}</p>
                    <p className="whitespace-pre-wrap text-sm text-foreground">{summary.note}</p>
                  </div>
                )}
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => {
                    setSummary(null)
                    onDone?.()
                  }}
                >
                  {t("center.viewMyOrders")}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
