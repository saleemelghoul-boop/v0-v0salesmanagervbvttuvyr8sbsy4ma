""use client"

// Force rebuild - v0 cache clear"

import { useState, useEffect } from "react"
import useSWR from "swr"
import { useAuth } from "@/lib/auth-context"
import { useLanguage } from "@/lib/language-context"
import { db, type BankTransfer } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { compressImage } from "@/lib/image-compressor"
import { Upload, Trash2, Check, Clock, X as XIcon, Plus, Eye } from "lucide-react"
import Image from "next/image"

export function BankTransfersView() {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [formData, setFormData] = useState({
    customer_name: "",
    bank_name: "",
    amount: "",
    transfer_date: new Date().toISOString().split("T")[0],
    notes: "",
  })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [selectedTransfer, setSelectedTransfer] = useState<BankTransfer | null>(null)
  const [viewImageDialog, setViewImageDialog] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isSelectAll, setIsSelectAll] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")

  // Fetch transfers for current sales rep
  const {
    data: transfers = [],
    isLoading,
    mutate: refreshTransfers,
  } = useSWR(
    user?.id ? `bank-transfers-${user.id}` : null,
    async () => {
      if (!user?.id) return []
      const data = await db.getBankTransfers(user.id)
      return data || []
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    }
  )

  const handleImageSelect = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      alert("حجم الصورة كبير جداً. الحد الأقصى 10 ميجابايت")
      return
    }

    try {
      const compressed = await compressImage(file, {
        maxWidthOrHeight: 1024,
        maxSizeKB: 300,
        quality: 0.85,
      })

      setImageFile(file)
      setImagePreview(compressed)
    } catch (error) {
      console.error("[v0] Error compressing image:", error)
      alert("فشل ضغط الصورة")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!user?.id) return
    if (!formData.customer_name || !formData.bank_name || !formData.amount || !imagePreview) {
      alert("يرجى ملء جميع الحقول المطلوبة ورفع صورة الحوالة")
      return
    }

    setIsUploading(true)
    try {
      console.log("[v0] Uploading transfer with data:", {
        customer_name: formData.customer_name,
        bank_name: formData.bank_name,
        amount: formData.amount,
        image_size: imageFile?.size,
      })

      const transfer = await db.addBankTransfer({
        sales_rep_id: user.id,
        customer_id: `customer-${Date.now()}`,
        customer_name: formData.customer_name,
        bank_name: formData.bank_name,
        transfer_number: `${formData.bank_name}-${Date.now()}`,
        amount: parseFloat(formData.amount),
        transfer_date: formData.transfer_date,
        transfer_image_url: imagePreview,
        transfer_image_size: imageFile?.size || 0,
        status: "pending",
        notes: formData.notes || undefined,
        sales_rep_name: user.full_name || user.username || "Unknown",
      })

      console.log("[v0] Transfer upload result:", transfer)

      if (transfer) {
        alert("تم رفع الحوالة بنجاح")
        setFormData({
          customer_name: "",
          bank_name: "",
          amount: "",
          transfer_date: new Date().toISOString().split("T")[0],
          notes: "",
        })
        setImageFile(null)
        setImagePreview(null)
        setIsDialogOpen(false)
        await refreshTransfers()
      } else {
        console.error("[v0] Transfer returned null")
        alert("فشل رفع الحوالة - يرجى التحقق من البيانات المدخلة")
      }
    } catch (error) {
      console.error("[v0] Error uploading transfer:", error)
      alert(`حدث خطأ: ${error instanceof Error ? error.message : "فشل غير معروف"}`)
    } finally {
      setIsUploading(false)
    }
  }

  const handleSelectAll = () => {
    if (isSelectAll) {
      setSelectedIds(new Set())
      setIsSelectAll(false)
    } else {
      setSelectedIds(new Set(transfers.map(t => t.id)))
      setIsSelectAll(true)
    }
  }

  const handleSelectTransfer = (id: string) => {
    const newSet = new Set(selectedIds)
    if (newSet.has(id)) {
      newSet.delete(id)
    } else {
      newSet.add(id)
    }
    setSelectedIds(newSet)
    setIsSelectAll(newSet.size === transfers.length)
  }

  const handleDeleteSingle = async (id: string) => {
    if (!confirm("هل تريد حذف هذه الحوالة؟")) return
    try {
      await db.deleteBankTransfer(id)
      await refreshTransfers()
      setSuccessMessage("تم حذف الحوالة بنجاح")
      setTimeout(() => setSuccessMessage(""), 3000)
    } catch (error) {
      alert("فشل حذف الحوالة")
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) {
      alert("اختر حوالات للحذف")
      return
    }
    if (!confirm(`حذف ${selectedIds.size} حوالة؟`)) return
    
    try {
      for (const id of Array.from(selectedIds)) {
        await db.deleteBankTransfer(id)
      }
      await refreshTransfers()
      setSelectedIds(new Set())
      setIsSelectAll(false)
      setSuccessMessage(`تم حذف ${selectedIds.size} حوالة بنجاح`)
      setTimeout(() => setSuccessMessage(""), 3000)
    } catch (error) {
      alert("فشل حذف الحوالات")
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  const pendingCount = transfers.filter((t) => t.status === "pending").length
  const approvedCount = transfers.filter((t) => t.status === "approved").length
  const rejectedCount = transfers.filter((t) => t.status === "rejected").length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("admin.bankTransfers") || "الحوالات المصرفية"}</h2>
          <p className="text-sm text-muted-foreground">
            {t("admin.bankTransfersDesc") || "إدارة الحوالات المصرفية والسداد"}
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              {t("admin.addTransfer") || "إضافة حوالة"}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("admin.newTransfer") || "حوالة مصرفية جديدة"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>{t("admin.customerName") || "اسم العميل"}</Label>
                <Input
                  placeholder="اسم العميل"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>{t("admin.bankName") || "اسم المصرف"}</Label>
                <Input
                  placeholder="أدخل اسم المصرف"
                  value={formData.bank_name}
                  onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("admin.amount") || "المبلغ"}</Label>
                  <Input
                    type="number"
                    placeholder="المبلغ"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("admin.transferDate") || "تاريخ الحوالة"}</Label>
                  <Input
                    type="date"
                    value={formData.transfer_date}
                    onChange={(e) => setFormData({ ...formData, transfer_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>{t("admin.transferImage") || "صورة الحوالة"}</Label>
                <div className="border-2 border-dashed rounded-lg p-4 text-center">
                  {imagePreview ? (
                    <div className="space-y-2">
                      <Image
                        src={imagePreview}
                        alt="Preview"
                        width={200}
                        height={150}
                        className="mx-auto rounded max-h-40 object-contain"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setImagePreview(null)
                          setImageFile(null)
                        }}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        حذف الصورة
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">انقر لاختيار صورة</p>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) handleImageSelect(file)
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>{t("admin.notes") || "ملاحظات"}</Label>
                <Textarea
                  placeholder="ملاحظات إضافية..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                />
              </div>

              <Button type="submit" className="w-full" disabled={isUploading}>
                {isUploading ? "جاري الرفع..." : "رفع الحوالة"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">قيد الانتظار</p>
                <p className="text-2xl font-bold">{pendingCount}</p>
              </div>
              <Clock className="h-8 w-8 text-yellow-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">مقبولة</p>
                <p className="text-2xl font-bold">{approvedCount}</p>
              </div>
              <Check className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">مرفوضة</p>
                <p className="text-2xl font-bold">{rejectedCount}</p>
              </div>
              <XIcon className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions */}
      {transfers.length > 0 && (
        <div className="flex flex-wrap gap-2 p-4 bg-card border border-border rounded-lg mb-4 items-center">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="select-all"
              checked={isSelectAll && selectedIds.size > 0}
              onChange={handleSelectAll}
              className="w-5 h-5 cursor-pointer"
            />
            <label htmlFor="select-all" className="text-sm font-semibold cursor-pointer">
              تحديد الكل ({selectedIds.size}/{transfers.length})
            </label>
          </div>
          
          {selectedIds.size > 0 && (
            <>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeleteSelected}
                disabled={isUploading}
              >
                حذف المحدد ({selectedIds.size})
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedIds(new Set())
                  setIsSelectAll(false)
                }}
                disabled={isUploading}
              >
                إلغاء التحديد
              </Button>
            </>
          )}
        </div>
      )}

      {/* Success Message */}
      {successMessage && (
        <div className="p-3 bg-green-100 border border-green-300 text-green-800 rounded-lg mb-4 text-sm">
          {successMessage}
        </div>
      )}

      {/* Transfers List */}
      {transfers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Upload className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
            <p className="text-muted-foreground">لا توجد حوالات مصرفية</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {transfers.map((transfer) => (
            <Card
              key={transfer.id}
              className={selectedIds.has(transfer.id) ? "ring-2 ring-primary bg-primary/5" : ""}
            >
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(transfer.id)}
                    onChange={() => handleSelectTransfer(transfer.id)}
                    className="w-5 h-5 mt-1 cursor-pointer"
                  />
                  
                  <div className="flex-1">
                    <h3 className="font-semibold">{transfer.customer_name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {transfer.bank_name} - {transfer.transfer_number}
                    </p>
                    <p className="text-sm font-medium mt-1">{transfer.amount} د.ع</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {transfer.transfer_image_url && (
                      <Dialog open={viewImageDialog} onOpenChange={setViewImageDialog}>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedTransfer(transfer)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>صورة الحوالة - {selectedTransfer?.customer_name}</DialogTitle>
                          </DialogHeader>
                          {selectedTransfer?.transfer_image_url && (
                            <div className="space-y-3">
                              <div className="relative w-full min-h-80 bg-muted flex items-center justify-center rounded-lg overflow-auto">
                                {selectedTransfer.transfer_image_url.startsWith('data:') ? (
                                  <img
                                    src={selectedTransfer.transfer_image_url}
                                    alt="Transfer"
                                    className="max-w-full max-h-80 object-contain rounded-lg"
                                  />
                                ) : (
                                  <Image
                                    src={selectedTransfer.transfer_image_url}
                                    alt="Transfer"
                                    width={500}
                                    height={400}
                                    className="max-w-full h-auto rounded-lg object-contain"
                                  />
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                الحجم: {((selectedTransfer.transfer_image_size || 0) / 1024).toFixed(1)} KB
                              </div>
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                    )}
                    <span
                      className={`px-2 py-1 rounded text-xs font-semibold ${
                        transfer.status === "pending"
                          ? "bg-yellow-100 text-yellow-800"
                          : transfer.status === "approved"
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                      }`}
                    >
                      {transfer.status === "pending"
                        ? "قيد الانتظار"
                        : transfer.status === "approved"
                          ? "مقبولة"
                          : "مرفوضة"}
                    </span>
                    
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDeleteSingle(transfer.id)}
                      disabled={isUploading}
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
