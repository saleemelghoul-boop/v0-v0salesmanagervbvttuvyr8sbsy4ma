"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { db, type Customer } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Send, RefreshCw, Camera, Upload, Save, Trash2, Loader2, Check, Phone, MapPin } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { useLanguage } from "@/lib/language-context"
import { compressImage, compressImages, getFileSizeInfo } from "@/lib/image-compressor"
import { CustomerSearch } from "@/components/customer-search"
import { CustomerQuickStats } from "@/components/sales-rep/customer-quick-stats"

export function CreateOrderView() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [attachedImages, setAttachedImages] = useState<string[]>([])
  const [textOrder, setTextOrder] = useState("")
  const [compressing, setCompressing] = useState(false)
  const [compressionProgress, setCompressionProgress] = useState({ completed: 0, total: 0 })
  const [orders, setOrders] = useState<any[]>([])

  useEffect(() => {
    const preSelectedId = sessionStorage.getItem("selectedCustomerId")
    if (preSelectedId) {
      setSelectedCustomerId(preSelectedId)
      sessionStorage.removeItem("selectedCustomerId")
    }
    loadData()
  }, [user?.id])

  const loadData = async () => {
    setLoading(true)
    try {
      const allCustomers = await db.getCustomers()
      const myCustomers = allCustomers.filter((c) => c.sales_rep_id === user?.id)
      setCustomers(myCustomers)
      
      // Load orders for stats
      const allOrders = await db.getOrders()
      setOrders(allOrders)
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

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
          // Compress image before adding (max 500KB, 1080px)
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
        // Compress all images in parallel batches (max 500KB, 1080px each)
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
        setAttachedImages((prev) => [...prev, ...compressedImages])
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

  const handleSaveDraft = async () => {
    if (!selectedCustomerId && attachedImages.length === 0 && !textOrder.trim()) {
      alert("الرجاء اختيار العميل أو إضافة صور أو كتابة نص الطلبية")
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
        text_order: textOrder.trim() || undefined,
        images: attachedImages,
      })

      setSelectedCustomerId("")
      setAttachedImages([])
      setTextOrder("")

      alert("تم حفظ الطلبية كمسودة ✅")
    } catch (error) {
      console.error("Error saving draft:", error)
      alert("حدث خطأ أثناء حفظ المسودة")
    }
  }

  const handleSendToManager = async () => {
    if (attachedImages.length === 0 && !textOrder.trim()) {
      alert("⚠️ الرجاء إضافة صور أو كتابة نص الطلبية")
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
        text_order: textOrder.trim() || undefined,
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

      setSelectedCustomerId("")
      setAttachedImages([])
      setTextOrder("")

      alert('✅ تم إرسال الطلبية بنجاح\n\n📋 يمكنك متابعة حالتها من صفحة "طلبياتي"')
    } catch (error) {
      console.error("Error sending order:", error)
      alert("❌ حدث خطأ أثناء إرسال الطلبية")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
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
        <Button size="sm" variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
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
              <div className="space-y-2">
                {/* Search Bar - Now with better prominence */}
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground mb-2">
                    {customers.length} {customers.length === 1 ? "عميل متاح" : "عملاء متاحين"}
                  </p>
                  <CustomerSearch
                    customers={customers}
                    onSelectCustomer={(customer) => setSelectedCustomerId(customer.id)}
                    placeholder={t("createOrderView.selectCustomerPlaceholder")}
                    autoFocus={true}
                    showHighlights={true}
                  />
                </div>

                {/* Selected Customer Display - Enhanced */}
                {selectedCustomerId && (
                  <div className="flex flex-col gap-2 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-green-600 rounded-lg shadow-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Check className="h-5 w-5 text-green-600 flex-shrink-0" />
                          <div>
                            <p className="text-sm font-bold text-green-900">
                              {customers.find((c) => c.id === selectedCustomerId)?.name}
                            </p>
                            <p className="text-xs text-green-700 mt-1">
                              ✓ تم اختيار العميل بنجاح
                            </p>
                          </div>
                        </div>
                        
                        {/* Customer Details */}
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
                  </div>
                  
                  {/* Customer Quick Stats */}
                  <CustomerQuickStats 
                    customer={customers.find((c) => c.id === selectedCustomerId)!} 
                    orders={orders}
                  />
                )}

                {/* Fallback to Select for backward compatibility */}
                {!selectedCustomerId && (
                  <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("createOrderView.selectCustomerPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-green-200 bg-green-50/30">
        <CardContent className="p-4">
          <Label className="mb-3 block">{t("createOrderView.writeOrderText")}</Label>
          <p className="mb-2 text-xs text-muted-foreground">{t("createOrderView.writeOrderTextDescription")}</p>
          <Textarea
            value={textOrder}
            onChange={(e) => setTextOrder(e.target.value)}
            placeholder={t("createOrderView.writeOrderTextPlaceholder")}
            className="min-h-[120px] resize-none bg-white"
            dir="rtl"
          />
          {textOrder.trim() && (
            <p className="mt-2 text-xs text-green-600">
              ✓ {t("createOrderView.textWritten", { count: textOrder.trim().length })}
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-yellow-200 bg-yellow-50/30">
        <CardContent className="p-4">
          <Label className="mb-3 block">{t("createOrderView.attachImages")}</Label>
          <p className="mb-2 text-xs text-muted-foreground">{t("createOrderView.attachImagesDescription")}</p>
          <div className="flex gap-2">
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1 bg-white" 
              onClick={handleCameraCapture}
              disabled={compressing}
            >
              {compressing ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              ) : (
                <Camera className="ml-2 h-4 w-4" />
              )}
              {t("createOrderView.captureImage")}
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1 bg-white" 
              onClick={handleImageUpload}
              disabled={compressing}
            >
              {compressing ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="ml-2 h-4 w-4" />
              )}
              {t("createOrderView.selectFromGallery")}
            </Button>
          </div>
          {compressing && (
            <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-blue-700">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  جاري ضغط الصور... ({compressionProgress.completed}/{compressionProgress.total})
                </span>
              </div>
              <div className="mt-2 h-2 bg-blue-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ 
                    width: compressionProgress.total > 0 
                      ? `${(compressionProgress.completed / compressionProgress.total) * 100}%` 
                      : '0%' 
                  }}
                />
              </div>
              <p className="mt-1 text-xs text-blue-600">
                يتم ضغط الصور إلى حد أقصى 500KB لكل صورة
              </p>
            </div>
          )}
          {attachedImages.length > 0 && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  الصور المرفقة ({attachedImages.length})
                </span>
                {attachedImages.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8"
                    onClick={() => setAttachedImages([])}
                  >
                    <Trash2 className="ml-1 h-3 w-3" />
                    حذف الكل
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {attachedImages.map((img, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={img || "/placeholder.svg"}
                      alt={`${t("createOrderView.image")} ${index + 1}`}
                      className="h-24 w-full rounded-lg border-2 border-yellow-200 object-cover"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="destructive"
                      className="absolute left-1 top-1 h-8 w-8 rounded-full shadow-lg opacity-90 hover:opacity-100"
                      onClick={() => removeImage(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <span className="absolute bottom-1 right-1 bg-black/60 text-white text-xs px-1.5 py-0.5 rounded">
                      {index + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button onClick={handleSaveDraft} variant="outline" className="flex-1 bg-transparent" disabled={submitting}>
          <Save className="ml-2 h-4 w-4" />
          {t("createOrderView.saveDraft")}
        </Button>
        <Button onClick={handleSendToManager} className="flex-1" disabled={submitting}>
          <Send className="ml-2 h-4 w-4" />
          {submitting ? t("createOrderView.sending") : t("createOrderView.sendToManager")}
        </Button>
      </div>
    </div>
  )
}
