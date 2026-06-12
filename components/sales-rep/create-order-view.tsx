"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/lib/auth-context"
import { db, type Customer, type Order } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Send, RefreshCw, Camera, Upload, Save, Trash2, Loader2, Check, FileText } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { useLanguage } from "@/lib/language-context"
import { compressImage, compressImages, getFileSizeInfo } from "@/lib/image-compressor"
import { CustomerSearch } from "@/components/customer-search"

export function CreateOrderView({ showDraftsOnly }: { showDraftsOnly?: boolean } = {}) {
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
  const [draftItems, setDraftItems] = useState<Array<{ productId: string; sku?: string; group?: string; quantity: number }>>([])
  const [productIdInput, setProductIdInput] = useState("")
  const [skuInput, setSkuInput] = useState("")
  const [groupInput, setGroupInput] = useState("")
  const [quantityInput, setQuantityInput] = useState("1")
  const [savedDrafts, setSavedDrafts] = useState<Order[]>([])
  const [activeTab, setActiveTab] = useState<"new" | "drafts">(showDraftsOnly ? "drafts" : "new")

  // Memoize loadData to avoid infinite useEffect loops
  const loadData = useCallback(async () => {
    if (!user?.id) {
      console.log("[v0] Cannot load data: user ID not available")
      setLoading(false)
      return
    }
    
    setLoading(true)
    try {
      // Load customers
      const allCustomers = await db.getCustomers()
      const myCustomers = allCustomers.filter((c) => c.sales_rep_id === user.id)
      setCustomers(myCustomers)
      console.log("[v0] Loaded", myCustomers.length, "customers for sales rep")

      console.log("[v0] === LOADING DRAFTS FOR SALES REP ===")
      console.log("[v0] Sales Rep ID:", user.id)
      
      // Try primary method: fetch drafts assigned to this specific sales rep
      let supabaseDrafts: Order[] = []
      try {
        supabaseDrafts = await db.getDraftsForSalesRep(user.id)
        console.log("[v0] Primary method returned:", supabaseDrafts.length, "drafts")
      } catch (err) {
        console.error("[v0] Primary method failed:", err)
        
        // Fallback 1: Try fetching all drafts to see what's in the database
        console.log("[v0] Trying fallback: fetching ALL drafts to inspect")
        const allDrafts = await db.getAllDrafts()
        console.log("[v0] Total drafts in database:", allDrafts.length)
        
        if (allDrafts.length > 0) {
          console.log("[v0] All drafts sample:", JSON.stringify(allDrafts.slice(0, 3), null, 2))
          // Filter for this sales rep
          supabaseDrafts = allDrafts.filter((d) => d.sales_rep_id === user.id)
          console.log("[v0] After filtering for this rep:", supabaseDrafts.length)
        }
      }
      
      // Load locally stored drafts (created by this rep on this device)
      const draftsKey = `drafts_${user.id}`
      let localDrafts: Order[] = []
      
      try {
        const storedDrafts = localStorage.getItem(draftsKey)
        if (storedDrafts) {
          localDrafts = JSON.parse(storedDrafts)
          console.log("[v0] Loaded", localDrafts.length, "drafts from localStorage")
        }
      } catch (e) {
        console.error("[v0] Error reading localStorage:", e)
      }
      
      // Combine both sources, removing duplicates
      const combinedDrafts: Order[] = []
      const seenIds = new Set<string>()
      
      // Add Supabase drafts first
      for (const draft of supabaseDrafts) {
        if (draft.id && !seenIds.has(draft.id)) {
          combinedDrafts.push(draft)
          seenIds.add(draft.id)
        }
      }
      
      // Add local drafts if not already present
      for (const draft of localDrafts) {
        if (draft.id && !seenIds.has(draft.id)) {
          combinedDrafts.push(draft)
          seenIds.add(draft.id)
        }
      }
      
      setSavedDrafts(combinedDrafts)
      console.log("[v0] === DRAFTS LOADED COMPLETE ===")
      console.log("[v0] Final draft count:", combinedDrafts.length)
      if (combinedDrafts.length > 0) {
        console.log("[v0] Drafts:", combinedDrafts.map((d) => ({ id: d.id, customer: d.customer_name, status: d.status })))
      }
    } catch (error) {
      console.error("[v0] Unexpected error loading data:", error)
      setSavedDrafts([])
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) {
      console.log("[v0] Waiting for auth context...")
      return
    }
    const preSelectedId = sessionStorage.getItem("selectedCustomerId")
    if (preSelectedId) {
      setSelectedCustomerId(preSelectedId)
      sessionStorage.removeItem("selectedCustomerId")
    }
    loadData()
  }, [user?.id, loadData])

  // Reload drafts when switching to drafts tab to ensure fresh data from Supabase
  useEffect(() => {
    if (activeTab === "drafts" && user?.id) {
      console.log("[v0] Drafts tab opened - reloading from Supabase")
      loadData()
    }
  }, [activeTab, user?.id, loadData])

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

  const addDraftItem = () => {
    if (!productIdInput.trim()) {
      alert("الرجاء إدخال رقم الصنف")
      return
    }

    const quantity = parseInt(quantityInput) || 1
    if (quantity < 1) {
      alert("الكمية يجب أن تكون 1 أو أكثر")
      return
    }

    const existingItem = draftItems.find(item => item.productId === productIdInput.trim())
    if (existingItem) {
      setDraftItems(draftItems.map(item =>
        item.productId === productIdInput.trim()
          ? { ...item, quantity: item.quantity + quantity }
          : item
      ))
    } else {
      setDraftItems([...draftItems, { 
        productId: productIdInput.trim(), 
        sku: skuInput.trim() || undefined,
        group: groupInput.trim() || undefined,
        quantity 
      }])
    }

    setProductIdInput("")
    setSkuInput("")
    setGroupInput("")
    setQuantityInput("1")
  }

  const removeDraftItem = (productId: string) => {
    setDraftItems(draftItems.filter(item => item.productId !== productId))
  }

  const handleSaveDraft = () => {
    if (!user?.id) {
      alert("خطأ: لم يتم تحميل بيانات المستخدم بعد")
      return
    }

    if (!selectedCustomerId && attachedImages.length === 0 && !textOrder.trim() && draftItems.length === 0) {
      alert("الرجاء اختيار العميل أو إضافة صور أو كتابة نص الطلبية أو إضافة أصناف")
      return
    }

    try {
      const customer = customers.find((c) => c.id === selectedCustomerId)

      console.log("[v0] Saving draft to localStorage for sales rep:", user.id)

      // Create draft object
      const newDraft = {
        id: `draft_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sales_rep_id: user.id,
        customer_id: selectedCustomerId || "",
        customer_name: customer?.name || "",
        status: "draft" as const,
        total: 0,
        text_order: textOrder.trim() || undefined,
        images: attachedImages.length > 0 ? attachedImages : undefined,
        items: draftItems.length > 0 ? draftItems : undefined,
        created_at: new Date().toISOString(),
      }

      // Get existing drafts from localStorage
      const draftsKey = `drafts_${user.id}`
      const storedDrafts = localStorage.getItem(draftsKey)
      let allDrafts = []
      
      if (storedDrafts) {
        try {
          allDrafts = JSON.parse(storedDrafts)
        } catch (e) {
          console.error("[v0] Error parsing stored drafts:", e)
          allDrafts = []
        }
      }

      // Add new draft
      allDrafts.push(newDraft)

      // Save back to localStorage
      localStorage.setItem(draftsKey, JSON.stringify(allDrafts))

      // Update state immediately
      setSavedDrafts(allDrafts)

      // Clear form
      setSelectedCustomerId("")
      setAttachedImages([])
      setTextOrder("")
      setDraftItems([])
      setProductIdInput("")
      setQuantityInput("1")

      alert("تم حفظ الطلبية كمسودة ✅")
    } catch (error) {
      console.error("[v0] Error saving draft:", error)
      alert("حدث خطأ أثناء حفظ المسودة")
    }
  }

  const handleSendToManager = async () => {
    if (!user?.id) {
      alert("خطأ: لم يتم تحميل بيانات المستخدم بعد")
      return
    }

    if (attachedImages.length === 0 && !textOrder.trim() && draftItems.length === 0) {
      alert("الرجاء إضافة صور أو كتابة نص الطلبية أو إضافة أصناف")
      return
    }

    if (!selectedCustomerId) {
      alert("الرجاء اختيار العميل")
      return
    }

    setSubmitting(true)
    try {
      const customer = customers.find((c) => c.id === selectedCustomerId)

      console.log("[v0] === SEND ORDER START ===")
      console.log("[v0] Sales Rep ID:", user.id)
      console.log("[v0] Customer ID:", selectedCustomerId, "Name:", customer?.name)
      console.log("[v0] Total Items to Send:", draftItems.length)
      console.log("[v0] Items Details:", JSON.stringify(draftItems))
      console.log("[v0] Images Count:", attachedImages.length)

      // Create the order
      const newOrder = await db.addOrder({
        sales_rep_id: user.id,
        customer_id: selectedCustomerId,
        customer_name: customer?.name || "طلبية",
        status: "pending",
        total: 0,
        text_order: textOrder.trim() || undefined,
        images: attachedImages.length > 0 ? attachedImages : undefined,
      })

      if (!newOrder || !newOrder.id) {
        throw new Error("Failed to create order - no order ID returned")
      }

      console.log("[v0] Order Created Successfully. ID:", newOrder.id)

      // Save order items - with better error handling
      if (draftItems.length > 0) {
        console.log("[v0] === SAVING ITEMS TO DATABASE ===")
        const itemResults = []
        
        for (const item of draftItems) {
          try {
            console.log(`[v0] Saving Item: ID=${item.productId}, SKU=${item.sku}, Group=${item.group}, Qty=${item.quantity}, OrderID=${newOrder.id}`)
            const result = await db.addOrderItem({
              order_id: newOrder.id,
              product_name: item.productId,
              quantity: item.quantity,
              sku: item.sku,
              group: item.group,
              price: 0,
            })
            
            if (result) {
              console.log(`[v0] ✓ Item ${item.productId} saved successfully. Result:`, result)
              itemResults.push({ success: true, item: item.productId, result })
            } else {
              console.error(`[v0] ✗ Item ${item.productId} failed - addOrderItem returned null`)
              itemResults.push({ success: false, item: item.productId, error: "addOrderItem returned null" })
            }
          } catch (itemError) {
            console.error(`[v0] ✗ Exception saving item ${item.productId}:`, itemError)
            itemResults.push({ success: false, item: item.productId, error: String(itemError) })
          }
        }
        
        const successCount = itemResults.filter((r) => r.success).length
        console.log(`[v0] === ITEMS SAVE COMPLETE: ${successCount}/${draftItems.length} saved ===`)
        console.log("[v0] Item Results:", JSON.stringify(itemResults, null, 2))
      }

      // Send notifications to admins
      try {
        const users = await db.getUsers()
        const admins = users.filter((u) => u.role === "admin")
        console.log("[v0] Sending notifications to", admins.length, "admins")

        for (const admin of admins) {
          await db.addNotification({
            user_id: admin.id,
            message: `طلبية جديدة من ${user?.full_name || user?.username}${customer?.name ? ` للعميل ${customer.name}` : ""} - ${draftItems.length} صنف`,
            type: "order_submitted",
            is_read: false,
            related_order_id: newOrder.id,
          })
        }
        console.log("[v0] Notifications sent successfully")
      } catch (notifError) {
        console.error("[v0] Error sending notifications:", notifError)
      }

      // Clear form
      setSelectedCustomerId("")
      setAttachedImages([])
      setTextOrder("")
      setDraftItems([])
      setProductIdInput("")
      setQuantityInput("1")

      console.log("[v0] === SEND ORDER COMPLETE ===")
      alert('تم إرسال الطلبية بنجاح ✅\nالأصناف المرسلة: ' + draftItems.length)
    } catch (error) {
      console.error("[v0] === ERROR SENDING ORDER ===", error)
      alert("حدث خطأ أثناء إرسال الطلبية:\n" + (error instanceof Error ? error.message : String(error)))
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

      {!showDraftsOnly && (
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab("new")}
            className={`px-4 py-2 font-medium text-sm transition-colors ${
              activeTab === "new"
                ? "border-b-2 border-blue-600 text-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            طلبية جديدة
          </button>
          <button
            onClick={() => setActiveTab("drafts")}
            className={`px-4 py-2 font-medium text-sm transition-colors flex items-center gap-1 ${
              activeTab === "drafts"
                ? "border-b-2 border-blue-600 text-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <FileText className="h-4 w-4" />
            المسودات المحفوظة ({savedDrafts.length})
          </button>
        </div>
      )}

      {(activeTab === "drafts" || showDraftsOnly) && (
        <Card>
          <CardContent className="p-4">
            {savedDrafts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">لا توجد مسودات محفوظة</p>
            ) : (
              <div className="space-y-3">
                {savedDrafts.map((draft) => (
                  <div key={draft.id} className="p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{draft.customer_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(draft.created_at).toLocaleString("ar-SA")}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedCustomerId(draft.customer_id)
                          setTextOrder(draft.text_order || "")
                          if (draft.items && Array.isArray(draft.items)) {
                            setDraftItems(draft.items)
                          }
                          if (draft.images) {
                            try {
                              setAttachedImages(typeof draft.images === "string" ? JSON.parse(draft.images) : draft.images)
                            } catch (e) {
                              console.error("[v0] Error parsing draft images:", e)
                            }
                          }
                          setActiveTab("new")
                        }}
                      >
                        فتح
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "new" && !showDraftsOnly && (
        <div className="space-y-4">

      <Card>
        <CardContent className="p-4">
          <div className="space-y-3">
            <Label>{t("createOrderView.selectCustomer")}</Label>
            {customers.length === 0 ? (
              <p className="text-sm text-destructive">{t("createOrderView.noCustomers")}</p>
            ) : (
              <div className="space-y-2">
                {/* Search Bar */}
                <CustomerSearch
                  customers={customers}
                  onSelectCustomer={(customer) => setSelectedCustomerId(customer.id)}
                  placeholder={t("createOrderView.selectCustomerPlaceholder")}
                />

                {/* Selected Customer Display */}
                {selectedCustomerId && (
                  <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <Check className="h-4 w-4 text-green-600" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">
                        {customers.find((c) => c.id === selectedCustomerId)?.name}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedCustomerId("")}
                    >
                      تغيير
                    </Button>
                  </div>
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

      <Card className="border-blue-200 bg-blue-50/30">
        <CardContent className="p-4">
          <Label className="mb-3 block">الأصناف - اختر رقم الصنف والكمية</Label>
          
          <div className="space-y-3 bg-white p-3 border rounded-lg">
            <div className="grid grid-cols-4 gap-2">
              <div>
                <Label className="text-xs mb-1 block">رقم الصنف</Label>
                <input
                  type="text"
                  placeholder="مثال: 525"
                  value={productIdInput}
                  onChange={(e) => setProductIdInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") addDraftItem()
                  }}
                  className="w-full px-2 py-2 border rounded text-sm"
                />
              </div>
              <div>
                <Label className="text-xs mb-1 block">كود الصنف</Label>
                <input
                  type="text"
                  placeholder="اختياري"
                  value={skuInput}
                  onChange={(e) => setSkuInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") addDraftItem()
                  }}
                  className="w-full px-2 py-2 border rounded text-sm"
                />
              </div>
              <div>
                <Label className="text-xs mb-1 block">المجموعة</Label>
                <input
                  type="text"
                  placeholder="اختياري"
                  value={groupInput}
                  onChange={(e) => setGroupInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") addDraftItem()
                  }}
                  className="w-full px-2 py-2 border rounded text-sm"
                />
              </div>
              <div>
                <Label className="text-xs mb-1 block">الكمية</Label>
                <input
                  type="number"
                  min="1"
                  placeholder="1"
                  value={quantityInput}
                  onChange={(e) => setQuantityInput(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter") addDraftItem()
                  }}
                  className="w-full px-2 py-2 border rounded text-sm"
                />
              </div>
            </div>
            <Button
              type="button"
              onClick={addDraftItem}
              className="w-full mt-2 bg-blue-600 hover:bg-blue-700"
            >
              إضافة
            </Button>
          </div>

          {draftItems.length > 0 && (
            <div className="mt-4 p-3 bg-white border rounded-lg">
              <p className="text-sm font-semibold mb-2">الأصناف المضافة ({draftItems.length})</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-gray-100">
                      <th className="px-2 py-2 text-right">رقم الصنف</th>
                      <th className="px-2 py-2 text-right">كود الصنف</th>
                      <th className="px-2 py-2 text-right">المجموعة</th>
                      <th className="px-2 py-2 text-center">الكمية</th>
                      <th className="px-2 py-2 text-center">الحذف</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftItems.map((item) => (
                      <tr key={item.productId} className="border-b hover:bg-gray-50">
                        <td className="px-2 py-2 font-mono font-semibold text-blue-600">{item.productId}</td>
                        <td className="px-2 py-2 text-xs">{item.sku || '-'}</td>
                        <td className="px-2 py-2 text-xs">{item.group || '-'}</td>
                        <td className="px-2 py-2 text-center">{item.quantity}</td>
                        <td className="px-2 py-2 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeDraftItem(item.productId)}
                            className="h-6 w-6 p-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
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
                    <div className="h-24 w-full bg-gray-200 rounded-lg border-2 border-yellow-200 overflow-hidden">
                      {img && img.startsWith("data:") ? (
                        <img
                          src={img}
                          alt={`صورة ${index + 1}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-gray-300">
                          <span className="text-xs text-gray-600">صورة</span>
                        </div>
                      )}
                    </div>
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

      <div className="flex gap-3 pt-4">
        <Button 
          onClick={handleSaveDraft} 
          variant="outline" 
          className="flex-1 bg-blue-50 border-blue-300 hover:bg-blue-100" 
          disabled={submitting}
        >
          <Save className="ml-2 h-4 w-4" />
          حفظ كمسودة
        </Button>
        <Button 
          onClick={handleSendToManager} 
          className="flex-1 bg-green-600 hover:bg-green-700" 
          disabled={submitting}
        >
          <Send className="ml-2 h-4 w-4" />
          {submitting ? "جاري الإرسال..." : "إرسال للمدير"}
        </Button>
      </div>
        </div>
      )}
    </div>
  )
}
