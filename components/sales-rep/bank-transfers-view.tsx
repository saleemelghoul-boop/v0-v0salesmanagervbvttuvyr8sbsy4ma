"use client"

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
import { Upload, Trash2, Check, Clock, X as XIcon, Plus, Eye, Search, ChevronDown } from "lucide-react"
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
  const [bankSearch, setBankSearch] = useState("")
  const [bankDropdownOpen, setBankDropdownOpen] = useState(false)

  // Fetch admin-managed banks list
  const { data: banks = [] } = useSWR("banks-list", () => db.getBanks(), {
    revalidateOnFocus: true,
    keepPreviousData: true,
  })

  const filteredBanks = banks.filter((b) =>
    b.name.toLowerCase().includes(bankSearch.trim().toLowerCase())
  )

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
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-card border border-slate-200/80 dark:border-border rounded-2xl p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-[#1E2785] dark:text-sky-300">
            {language === "ar" ? "الحوالات المصرفية" : "Bank Transfers"}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === "ar" ? "إدارة الحوالات المصرفية ورفع إيصالات السداد" : "Manage bank transfers and payment receipts"}
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto gap-2 bg-[#1E2785] hover:bg-[#1E2785]/90 text-white rounded-xl h-11 px-5 font-semibold shadow-sm">
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              {language === "ar" ? "إضافة حوالة جديدة" : "New Transfer"}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-[#1E2785] dark:text-sky-300">
                {language === "ar" ? "حوالة مصرفية جديدة" : "New Bank Transfer"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>{language === "ar" ? "اسم العميل" : "Customer Name"}</Label>
                <Input
                  placeholder="اسم العميل"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2 relative">
                <Label>{language === "ar" ? "اسم المصرف" : "Bank Name"}</Label>
                <button
                  type="button"
                  onClick={() => setBankDropdownOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white dark:bg-card hover:border-[#00AEEF] transition-colors text-right"
                >
                  <span className={formData.bank_name ? "text-slate-900 dark:text-white font-medium" : "text-slate-400"}>
                    {formData.bank_name || (language === "ar" ? "اختر المصرف أو ابحث بالاسم..." : "Select or search bank...")}
                  </span>
                  <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
                {bankDropdownOpen && (
                  <div className="absolute z-50 w-full mt-1 bg-white dark:bg-card border border-slate-200 rounded-xl shadow-lg p-2 space-y-2">
                    <div className="relative">
                      <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                      <Input
                        placeholder={language === "ar" ? "ابحث باسم المصرف..." : "Search bank name..."}
                        value={bankSearch}
                        onChange={(e) => setBankSearch(e.target.value)}
                        className="pr-9 rounded-lg h-9 text-sm"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-1">
                      {filteredBanks.length > 0 ? (
                        filteredBanks.map((bank) => (
                          <button
                            key={bank.id}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, bank_name: bank.name })
                              setBankSearch("")
                              setBankDropdownOpen(false)
                            }}
                            className={`w-full text-right px-3 py-2 text-sm rounded-lg transition-colors ${
                              formData.bank_name === bank.name
                                ? "bg-[#1E2785]/10 text-[#1E2785] font-semibold"
                                : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {bank.name}
                          </button>
                        ))
                      ) : bankSearch.trim() ? (
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, bank_name: bankSearch.trim() })
                            setBankSearch("")
                            setBankDropdownOpen(false)
                          }}
                          className="w-full text-right px-3 py-2 text-sm rounded-lg bg-[#00AEEF]/10 text-[#1E2785] font-medium"
                        >
                          استخدام: «{bankSearch.trim()}»
                        </button>
                      ) : (
                        <p className="text-xs text-center text-slate-500 py-3">
                          لا توجد مصارف مضافة بعد — يمكنك كتابة اسم المصرف في مربع البحث أعلاه
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{language === "ar" ? "المبلغ" : "Amount"}</Label>
                  <Input
                    type="number"
                    placeholder="المبلغ"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>{language === "ar" ? "تاريخ الحوالة" : "Transfer Date"}</Label>
                  <Input
                    type="date"
                    value={formData.transfer_date}
                    onChange={(e) => setFormData({ ...formData, transfer_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>{language === "ar" ? "صورة الحوالة" : "Transfer Receipt"}</Label>
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 text-center bg-slate-50/50">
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
                      <Upload className="h-8 w-8 mx-auto text-[#00AEEF] mb-2" />
                      <p className="text-sm text-slate-600">انقر لاختيار صورة الحوالة</p>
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
                <Label>{language === "ar" ? "ملاحظات" : "Notes"}</Label>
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
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-white dark:bg-card border border-slate-200/80 dark:border-border rounded-2xl p-3 shadow-sm flex flex-col items-center text-center gap-1.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70">
            <Clock className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <p className="text-xl font-bold text-[#1E2785] dark:text-sky-300 numeric leading-none">{pendingCount}</p>
          <p className="text-[11px] font-medium text-slate-500">قيد الانتظار</p>
        </div>

        <div className="bg-white dark:bg-card border border-slate-200/80 dark:border-border rounded-2xl p-3 shadow-sm flex flex-col items-center text-center gap-1.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70">
            <Check className="h-4 w-4" strokeWidth={2.4} />
          </div>
          <p className="text-xl font-bold text-[#1E2785] dark:text-sky-300 numeric leading-none">{approvedCount}</p>
          <p className="text-[11px] font-medium text-slate-500">مقبولة</p>
        </div>

        <div className="bg-white dark:bg-card border border-slate-200/80 dark:border-border rounded-2xl p-3 shadow-sm flex flex-col items-center text-center gap-1.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200/70">
            <XIcon className="h-4 w-4" strokeWidth={2.4} />
          </div>
          <p className="text-xl font-bold text-[#1E2785] dark:text-sky-300 numeric leading-none">{rejectedCount}</p>
          <p className="text-[11px] font-medium text-slate-500">مرفوضة</p>
        </div>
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
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(transfer.id)}
                      onChange={() => handleSelectTransfer(transfer.id)}
                      className="w-4 h-4 mt-1 cursor-pointer shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="font-semibold text-[#1E2785] dark:text-sky-300 truncate">
                          {transfer.customer_name}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                            transfer.status === "pending"
                              ? "bg-amber-50 text-amber-700 border border-amber-200/80"
                              : transfer.status === "approved"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                                : "bg-rose-50 text-rose-700 border border-rose-200/80"
                          }`}
                        >
                          {transfer.status === "pending"
                            ? "قيد الانتظار"
                            : transfer.status === "approved"
                              ? "مقبولة"
                              : "مرفوضة"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 break-words">
                        {transfer.bank_name} - {transfer.transfer_number}
                      </p>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1 numeric">
                        {transfer.amount} د.ع
                      </p>
                    </div>
                  </div>

                  {/* Rejection Reason */}
                  {transfer.status === "rejected" && transfer.notes && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-800 text-xs leading-relaxed">
                      <span className="font-bold">سبب الرفض: </span>
                      <span>{transfer.notes}</span>
                    </div>
                  )}

                  {/* Actions Row - always fully visible on mobile */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {transfer.transfer_image_url && (
                      <Dialog open={viewImageDialog} onOpenChange={setViewImageDialog}>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 rounded-xl"
                            onClick={() => setSelectedTransfer(transfer)}
                          >
                            <Eye className="h-4 w-4" />
                            <span>عرض الصورة</span>
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="rounded-2xl">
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

                    <Button
                      variant="destructive"
                      size="sm"
                      className="gap-1.5 rounded-xl"
                      onClick={() => handleDeleteSingle(transfer.id)}
                      disabled={isUploading}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>حذف</span>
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
