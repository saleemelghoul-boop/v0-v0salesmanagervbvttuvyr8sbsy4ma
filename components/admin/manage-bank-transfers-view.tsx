"use client"

import { useState, useEffect } from "react"
import useSWR from "swr"
import { useLanguage } from "@/lib/language-context"
import { db, type BankTransfer } from "@/lib/database"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Check, X as XIcon, Eye, Filter } from "lucide-react"
import Image from "next/image"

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

  const pendingCount = allTransfers.filter((t) => t.status === "pending").length
  const approvedCount = allTransfers.filter((t) => t.status === "approved").length
  const rejectedCount = allTransfers.filter((t) => t.status === "rejected").length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold">إدارة الحوالات المصرفية</h2>
        <p className="text-sm text-muted-foreground">مراجعة وقبول الحوالات المصرفية من المندوبين</p>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card
          className={`cursor-pointer transition-all ${
            selectedFilter === "all" ? "ring-2 ring-primary" : ""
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
          className={`cursor-pointer transition-all ${
            selectedFilter === "pending" ? "ring-2 ring-yellow-500" : ""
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
          className={`cursor-pointer transition-all ${
            selectedFilter === "approved" ? "ring-2 ring-green-500" : ""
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
          className={`cursor-pointer transition-all ${
            selectedFilter === "rejected" ? "ring-2 ring-red-500" : ""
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
        <div className="space-y-3">
          {transfers.map((transfer) => (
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
                        className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap ${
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
                  <div className="flex items-center gap-2 pt-2 border-t">
                    {transfer.transfer_image_url && (
                      <Dialog open={viewImageDialog} onOpenChange={setViewImageDialog}>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedTransfer(transfer)}
                            className="gap-2"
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
                          className="flex-1 gap-1"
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
                              className="flex-1 gap-1"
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
                        className="flex-1 gap-1"
                        onClick={() => handleDeleteSingle(transfer.id)}
                        disabled={isProcessing}
                      >
                        حذف
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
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
