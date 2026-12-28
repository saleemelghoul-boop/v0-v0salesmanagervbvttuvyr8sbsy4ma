"use client"

import { useState, useEffect } from "react"
import useSWR from "swr"
import { useLanguage } from "@/lib/language-context"
import { db, type BankTransfer, type Bank } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Check, X as XIcon, Eye, Filter, Landmark, Plus, Trash2, ChevronDown, ChevronUp, User, Download, ExternalLink } from "lucide-react"
import Image from "next/image"

function getTransferImageFileName(transfer: BankTransfer) {
  const url = transfer.transfer_image_url || ""
  let extension = "jpg"

  if (url.startsWith("data:")) {
    const match = url.match(/^data:image\/([a-zA-Z0-9.+-]+)/)
    if (match) {
      const subtype = match[1].split("+")[0].toLowerCase()
      extension = subtype === "jpeg" ? "jpg" : subtype
    }
  } else {
    const match = url.split("?")[0].match(/\.([a-zA-Z0-9]{2,5})$/)
    if (match) extension = match[1].toLowerCase()
  }

  const reference = (transfer.transfer_number || transfer.id).replace(/[\\/:*?"<>|\s]+/g, "-")
  return `حوالة-${reference}.${extension}`
}

export function ManageBankTransfersView() {
  const { t, language } = useLanguage()
  const [selectedFilter, setSelectedFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending")
  const [sortBy, setSortBy] = useState<"date" | "amount" | "sales_rep" | "bank">("date")
  const [selectedRepName, setSelectedRepName] = useState<string | null>(null)
  const [selectedTransfer, setSelectedTransfer] = useState<BankTransfer | null>(null)
  const [viewImageDialog, setViewImageDialog] = useState(false)
  const [rejectNotes, setRejectNotes] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isSelectAll, setIsSelectAll] = useState(false)
  const [newBankName, setNewBankName] = useState("")
  const [isBankSaving, setIsBankSaving] = useState(false)
  const [showBanksDialog, setShowBanksDialog] = useState(false)
  const [isImageDownloading, setIsImageDownloading] = useState(false)
  const [collapsedReps, setCollapsedReps] = useState<Set<string>>(new Set())

  const {
    data: banks = [],
    mutate: refreshBanks,
  } = useSWR("banks-list", () => db.getBanks(), {
    revalidateOnFocus: true,
    keepPreviousData: true,
  })

  const handleAddBank = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newBankName.trim()) return
    setIsBankSaving(true)
    try {
      const added = await db.addBank(newBankName)
      if (added) {
        setNewBankName("")
        await refreshBanks()
        setSuccessMessage(`تمت إضافة المصرف: ${added.name}`)
        setTimeout(() => setSuccessMessage(""), 3000)
      } else {
        alert("تعذر إضافة المصرف. تأكد من تشغيل أمر SQL لجدول banks ومن عدم تكرار الاسم.")
      }
    } finally {
      setIsBankSaving(false)
    }
  }

  const handleDeleteBank = async (bank: Bank) => {
    if (!confirm(`هل تريد حذف مصرف "${bank.name}" من القائمة؟`)) return
    const ok = await db.deleteBank(bank.id)
    if (ok) {
      await refreshBanks()
    } else {
      alert("تعذر حذف المصرف")
    }
  }

  const toggleRepCollapse = (repName: string) => {
    setCollapsedReps((prev) => {
      const next = new Set(prev)
      if (next.has(repName)) next.delete(repName)
      else next.add(repName)
      return next
    })
  }

  // Fetch all transfers
  const {
    data: allTransfers = [],
    isLoading,
    mutate: refreshTransfers,
  } = useSWR(
    "all-bank-transfers",
    async () => {
      const data = await db.getBankTransfers()
      return data || []
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    },
  )

  const transfers = allTransfers.filter((t) => {
    if (selectedFilter !== "all" && t.status !== selectedFilter) return false
    if (selectedRepName && t.sales_rep_name !== selectedRepName) return false
    return true
  }).sort((a, b) => {
    switch (sortBy) {
      case "sales_rep":
        return (a.sales_rep_name || "").localeCompare(b.sales_rep_name || "", "ar")
      case "bank":
        return a.bank_name.localeCompare(b.bank_name, "ar")
      case "amount":
        return b.amount - a.amount
      case "date":
      default:
        return new Date(b.transfer_date).getTime() - new Date(a.transfer_date).getTime()
    }
  })

  // Get unique sales rep names
  const uniqueRepNames = Array.from(
    new Set(allTransfers.map(t => t.sales_rep_name).filter(Boolean))
  ).sort((a, b) => (a || "").localeCompare(b || "", "ar"))

  // Group filtered transfers by sales rep name
  const groupedTransfers = Array.from(
    transfers.reduce((map, transfer) => {
      const key = transfer.sales_rep_name || "مندوب غير معروف"
      const existing = map.get(key) || []
      existing.push(transfer)
      map.set(key, existing)
      return map
    }, new Map<string, BankTransfer[]>())
  ).sort(([a], [b]) => a.localeCompare(b, "ar"))

  const handleApprove = async (transfer: BankTransfer) => {
    if (!confirm("هل تريد قبول هذه الحوالة؟")) return

    setIsProcessing(true)
    try {
      const success = await db.updateBankTransferStatus(transfer.id, "approved")
      if (success) {
        setSuccessMessage("تم قبول الحوالة بنجاح")
        await refreshTransfers()
        setTimeout(() => setSuccessMessage(""), 3000)
      }
    } catch (error) {
      console.error("[v0] Error approving transfer:", error)
      alert("فشل قبول الحوالة")
    } finally {
      setIsProcessing(false)
    }
  }

  const handleReject = async (transfer: BankTransfer) => {
    if (!rejectNotes.trim()) {
      alert("يرجى كتابة سبب الرفض")
      return
    }

    setIsProcessing(true)
    try {
      const success = await db.updateBankTransferStatus(transfer.id, "rejected", rejectNotes)
      if (success) {
        setSuccessMessage("تم رفض الحوالة")
        await refreshTransfers()
        setRejectNotes("")
        setTimeout(() => setSuccessMessage(""), 3000)
      }
    } catch (error) {
      console.error("[v0] Error rejecting transfer:", error)
      alert("فشل رفض الحوالة")
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownloadImage = async (transfer: BankTransfer) => {
    const url = transfer.transfer_image_url
    if (!url) return

    const fileName = getTransferImageFileName(transfer)
    setIsImageDownloading(true)
    try {
      let href = url
      let objectUrl: string | null = null

      if (!url.startsWith("data:")) {
        const response = await fetch(url)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        objectUrl = URL.createObjectURL(await response.blob())
        href = objectUrl
      }

      const link = document.createElement("a")
      link.href = href
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)

      setSuccessMessage("تم حفظ صورة الحوالة")
      setTimeout(() => setSuccessMessage(""), 3000)
    } catch (error) {
      console.error("[v0] Direct transfer image download failed:", error)
      if (url.startsWith("data:")) {
        const previewWindow = window.open("", "_blank")
        if (previewWindow) {
          const image = previewWindow.document.createElement("img")
          image.src = url
          image.alt = "Transfer"
          image.style.maxWidth = "100%"
          previewWindow.document.body.appendChild(image)
        } else {
          alert("تعذر حفظ الصورة تلقائياً. يمكنك الضغط مطولاً على الصورة لاختيار حفظها.")
        }
      } else {
        window.open(url, "_blank", "noopener,noreferrer")
      }
    } finally {
      setIsImageDownloading(false)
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
      refreshTransfers()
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

    setIsProcessing(true)
    try {
      for (const id of Array.from(selectedIds)) {
        await db.deleteBankTransfer(id)
      }
      refreshTransfers()
      setSelectedIds(new Set())
      setIsSelectAll(false)
      setSuccessMessage(`تم حذف ${selectedIds.size} حوالة بنجاح`)
      setTimeout(() => setSuccessMessage(""), 3000)
    } catch (error) {
      alert("فشل حذف الحوالات")
    } finally {
      setIsProcessing(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  const pendingCount = allTransfers.filter((t) => t.status === "pending").length;
  const approvedCount = allTransfers.filter((t) => t.status === "approved").length;
  const rejectedCount = allTransfers.filter((t) => t.status === "rejected").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-card border border-slate-200/80 dark:border-border rounded-2xl p-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-[#1E2785] dark:text-sky-300">إدارة الحوالات المصرفية</h2>
          <p className="text-xs text-slate-500 mt-0.5">مراجعة وقبول الحوالات المصرفية مصنّفة حسب كل مندوب</p>
        </div>
        <Dialog open={showBanksDialog} onOpenChange={setShowBanksDialog}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-[#1E2785] hover:bg-[#1E2785]/90 text-white rounded-xl h-10 px-4">
              <Landmark className="h-4 w-4" />
              إدارة المصارف ({banks.length})
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-[#1E2785] flex items-center gap-2">
                <Landmark className="h-5 w-5 text-[#00AEEF]" />
                إدارة قائمة المصارف
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddBank} className="flex gap-2">
              <Input
                placeholder="أدخل اسم المصرف (مثال: مصرف الجمهورية)"
                value={newBankName}
                onChange={(e) => setNewBankName(e.target.value)}
                required
                className="rounded-xl"
              />
              <Button
                type="submit"
                disabled={isBankSaving}
                className="bg-[#1E2785] hover:bg-[#1E2785]/90 text-white rounded-xl shrink-0"
              >
                <Plus className="h-4 w-4 ml-1" />
                إضافة
              </Button>
            </form>
            <div className="space-y-2 mt-3">
              {banks.length === 0 ? (
                <p className="text-sm text-center text-slate-500 py-6">
                  لا توجد مصارف مضافة بعد. أضف أول مصرف ليظهر مباشرة لجميع المندوبين.
                </p>
              ) : (
                banks.map((bank) => (
                  <div
                    key={bank.id}
                    className="flex items-center justify-between px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl"
                  >
                    <span className="font-medium text-sm text-slate-800">{bank.name}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteBank(bank)}
                      className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card
          className={`cursor-pointer transition-all ${selectedFilter === "all" ? "ring-2 ring-primary" : ""
            }`}
          onClick={() => setSelectedFilter("all")}
        >
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">الإجمالي</p>
              <p className="text-2xl font-bold">{allTransfers.length}</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`cursor-pointer transition-all ${selectedFilter === "pending" ? "ring-2 ring-yellow-500" : ""
            }`}
          onClick={() => setSelectedFilter("pending")}
        >
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">قيد الانتظار</p>
              <p className="text-2xl font-bold text-yellow-600">{pendingCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`cursor-pointer transition-all ${selectedFilter === "approved" ? "ring-2 ring-green-500" : ""
            }`}
          onClick={() => setSelectedFilter("approved")}
        >
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">مقبولة</p>
              <p className="text-2xl font-bold text-green-600">{approvedCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`cursor-pointer transition-all ${selectedFilter === "rejected" ? "ring-2 ring-red-500" : ""
            }`}
          onClick={() => setSelectedFilter("rejected")}
        >
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">مرفوضة</p>
              <p className="text-2xl font-bold text-red-600">{rejectedCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search by Sales Rep */}
      <div className="flex flex-wrap gap-2 p-4 bg-card border border-border rounded-lg mb-4">
        <span className="text-sm font-semibold text-foreground py-2">البحث حسب المندوب:</span>
        <Button
          variant={selectedRepName === null ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setSelectedRepName(null)
            setIsSelectAll(false)
            setSelectedIds(new Set())
          }}
        >
          الكل
        </Button>
        {uniqueRepNames.map((repName) => (
          <Button
            key={repName}
            variant={selectedRepName === repName ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setSelectedRepName(repName)
              setIsSelectAll(false)
              setSelectedIds(new Set())
            }}
          >
            {repName}
          </Button>
        ))}
      </div>

      {/* Sort Options */}
      <div className="flex flex-wrap gap-2 p-4 bg-card border border-border rounded-lg">
        <span className="text-sm font-semibold text-foreground py-2">فرز حسب:</span>
        <Button
          variant={sortBy === "date" ? "default" : "outline"}
          size="sm"
          onClick={() => setSortBy("date")}
        >
          التاريخ
        </Button>
        <Button
          variant={sortBy === "sales_rep" ? "default" : "outline"}
          size="sm"
          onClick={() => setSortBy("sales_rep")}
        >
          اسم المندوب
        </Button>
        <Button
          variant={sortBy === "bank" ? "default" : "outline"}
          size="sm"
          onClick={() => setSortBy("bank")}
        >
          المصرف
        </Button>
        <Button
          variant={sortBy === "amount" ? "default" : "outline"}
          size="sm"
          onClick={() => setSortBy("amount")}
        >
          المبلغ
        </Button>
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
                disabled={isProcessing}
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
                disabled={isProcessing}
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
            <Filter className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
            <p className="text-muted-foreground">لا توجد حوالات مصرفية</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedTransfers.map(([repName, repTransfers]) => {
            const isCollapsed = collapsedReps.has(repName)
            const repTotal = repTransfers.reduce((sum, t) => sum + Number(t.amount || 0), 0)
            return (
              <div
                key={repName}
                className="bg-white dark:bg-card border border-slate-200/80 dark:border-border rounded-2xl shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleRepCollapse(repName)}
                  className="w-full flex items-center justify-between px-4 py-3.5 bg-slate-50/80 dark:bg-slate-800/40 hover:bg-slate-100/80 transition-colors border-b border-slate-200/60"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E2785]/10 text-[#1E2785]">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="text-right">
                      <h3 className="font-bold text-[#1E2785] dark:text-sky-300 text-sm sm:text-base">{repName}</h3>
                      <p className="text-xs text-slate-500 numeric">
                        {repTransfers.length} حوالة • الإجمالي: {repTotal.toLocaleString()} د.ع
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    {isCollapsed ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
                  </div>
                </button>
                {!isCollapsed && (
                  <div className="p-3 space-y-3">
                    {repTransfers.map((transfer) => (
            <Card
              key={transfer.id}
              className={selectedIds.has(transfer.id) ? "ring-2 ring-primary bg-primary/5" : ""}
            >
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {/* Checkbox and Main Info Row */}
                  <div className="flex items-start gap-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(transfer.id)}
                      onChange={() => handleSelectTransfer(transfer.id)}
                      className="w-5 h-5 mt-1 cursor-pointer"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-4">
                        {/* Sales Rep and Customer Info */}
                        <div className="flex-1">
                          <div className="flex items-baseline gap-2 mb-1">
                            <h3 className="font-bold text-lg text-foreground">{transfer.customer_name}</h3>
                            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                              {transfer.sales_rep_name || "مندوب غير معروف"}
                            </span>
                          </div>
                          <div className="space-y-2 mt-3 text-sm bg-secondary/40 p-3 rounded-lg">
                            <p className="font-medium text-foreground">
                              المصرف: <span className="text-primary">{transfer.bank_name}</span>
                            </p>
                            <p className="text-muted-foreground">المبلغ: <span className="font-semibold text-foreground">{transfer.amount.toLocaleString()}</span> د.ع</p>
                            <p className="text-muted-foreground text-xs">رقم: {transfer.transfer_number}</p>
                            <p className="text-muted-foreground text-xs">{new Date(transfer.transfer_date).toLocaleDateString("ar-IQ")}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="flex flex-col items-end gap-3">
                      <span
                        className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap ${transfer.status === "pending"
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
                    </div>
                  </div>

                  {/* Notes if exists */}
                  {transfer.notes && (
                    <div className="bg-secondary/30 p-2 rounded text-sm text-muted-foreground">
                      <p className="font-semibold text-xs mb-1">ملاحظات:</p>
                      <p>{transfer.notes}</p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t">
                    {transfer.transfer_image_url && (
                      <Dialog open={viewImageDialog} onOpenChange={setViewImageDialog}>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedTransfer(transfer)}
                            className="gap-2 min-h-10 sm:min-h-9 max-w-full h-auto py-2 whitespace-normal text-right"
                          >
                            <Eye className="h-4 w-4" />
                            عرض الصورة ({((transfer.transfer_image_size || 0) / 1024).toFixed(1)} KB)
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>صورة الحوالة - {transfer.customer_name}</DialogTitle>
                          </DialogHeader>
                          {selectedTransfer?.transfer_image_url && (
                            <div className="space-y-3">
                              <div className="relative w-full min-h-96 bg-muted flex items-center justify-center rounded-lg overflow-auto">
                                {selectedTransfer.transfer_image_url.startsWith('data:') ? (
                                  <img
                                    src={selectedTransfer.transfer_image_url}
                                    alt="Transfer"
                                    className="max-w-full max-h-96 object-contain rounded-lg"
                                  />
                                ) : (
                                  <Image
                                    src={selectedTransfer.transfer_image_url}
                                    alt="Transfer"
                                    width={800}
                                    height={600}
                                    className="max-w-full h-auto rounded-lg object-contain"
                                  />
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground bg-secondary/50 p-3 rounded">
                                <p>الحجم: {((selectedTransfer.transfer_image_size || 0) / 1024).toFixed(1)} KB</p>
                                <p>العميل: {selectedTransfer.customer_name}</p>
                                <p>المصرف: {selectedTransfer.bank_name}</p>
                                <p>المبلغ: {selectedTransfer.amount.toLocaleString()} د.ع</p>
                              </div>
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => handleDownloadImage(selectedTransfer)}
                                  disabled={isImageDownloading}
                                  className="min-h-11 sm:min-h-9 gap-2"
                                >
                                  <Download className="h-4 w-4" />
                                  {isImageDownloading ? "جاري حفظ الصورة..." : "حفظ الصورة"}
                                </Button>
                                {!selectedTransfer.transfer_image_url.startsWith("data:") && (
                                  <Button asChild variant="outline" size="sm" className="min-h-11 sm:min-h-9 gap-2">
                                    <a
                                      href={selectedTransfer.transfer_image_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <ExternalLink className="h-4 w-4" />
                                      فتح في تبويب جديد
                                    </a>
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                    )}

                    {transfer.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          variant="default"
                          className="flex-1 basis-32 min-h-10 sm:min-h-9 gap-1"
                          onClick={() => handleApprove(transfer)}
                          disabled={isProcessing}
                        >
                          <Check className="h-4 w-4" />
                          قبول
                        </Button>

                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="flex-1 basis-32 min-h-10 sm:min-h-9 gap-1"
                              disabled={isProcessing}
                            >
                              <XIcon className="h-4 w-4" />
                              رفض
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>رفض الحوالة</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <Textarea
                                placeholder="أدخل سبب الرفض..."
                                value={rejectNotes}
                                onChange={(e) => setRejectNotes(e.target.value)}
                                rows={3}
                              />
                              <Button
                                variant="destructive"
                                className="w-full"
                                onClick={() => {
                                  handleReject(transfer)
                                }}
                                disabled={isProcessing}
                              >
                                تأكيد الرفض
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </>
                    )}

                    <Button
                      size="sm"
                      variant="destructive"
                      className="w-full sm:w-auto sm:ms-auto min-h-11 sm:min-h-9 gap-1.5"
                      onClick={() => handleDeleteSingle(transfer.id)}
                      disabled={isProcessing}
                    >
                      <Trash2 className="h-4 w-4" />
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
          })}
        </div>
      )}
    </div>
  );
}
