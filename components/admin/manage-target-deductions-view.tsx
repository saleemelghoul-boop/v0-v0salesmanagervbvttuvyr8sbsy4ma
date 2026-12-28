"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { db, type User, type YearlyTarget, type TargetDeduction } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Plus, DollarSign, RotateCcw } from "lucide-react"
import { sendPushNotification } from "@/lib/notification-context"
import { toast } from "sonner"

export function ManageTargetDeductionsView() {
  const { t } = useLanguage()
  const [reps, setReps] = useState<User[]>([])
  const [selectedRep, setSelectedRep] = useState<User | null>(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const [target, setTarget] = useState<YearlyTarget | null>(null)
  const [deductions, setDeductions] = useState<TargetDeduction[]>([])
  const [loading, setLoading] = useState(false)
  const [isDeductDialogOpen, setIsDeductDialogOpen] = useState(false)
  const [isTargetDialogOpen, setIsTargetDialogOpen] = useState(false)
  const [mounted, setMounted] = useState(false)

  const [targetForm, setTargetForm] = useState({
    target_amount: "",
  })

  const [deductForm, setDeductForm] = useState({
    month: new Date().getMonth() + 1,
    deduction_amount: "",
    notes: "",
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      loadReps()
    }
  }, [mounted])

  useEffect(() => {
    if (selectedRep && mounted) {
      loadTargetData()
    }
  }, [selectedRep, year, mounted])

  const loadReps = async () => {
    try {
      const users = await db.getUsers()
      const salesReps = users.filter((u) => u.role === "sales_rep" && !isDentalCenterAccount(u))
      setReps(salesReps)
      if (salesReps.length > 0) {
        setSelectedRep(salesReps[0])
      }
    } catch (error) {
      console.error("[v0] Error loading reps:", error)
    }
  }

  const loadTargetData = async () => {
    if (!selectedRep) return
    setLoading(true)
    try {
      const targetData = await db.getYearlyTarget(selectedRep.id, year)
      setTarget(targetData)
      if (targetData && (targetData.yearly_target || (targetData as any).target_amount)) {
        const amount = Number(targetData.yearly_target || (targetData as any).target_amount || 0)
        setTargetForm({ target_amount: amount.toString() })
      } else {
        setTargetForm({ target_amount: "" })
      }

      const deductionsData = await db.getDeductions(selectedRep.id, year)
      setDeductions(Array.isArray(deductionsData) ? deductionsData : [])
    } catch (error) {
      console.error("[v0] Error loading target data:", error)
      setDeductions([])
    } finally {
      setLoading(false)
    }
  }

  const handleSetTarget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRep) return

    try {
      const amount = Number.parseFloat(targetForm.target_amount)
      if (isNaN(amount) || amount <= 0) {
        toast.error("يرجى إدخال مبلغ صحيح للهدف")
        return
      }

      console.log(
        `[v0] Setting target for ${selectedRep.full_name} (ID: ${selectedRep.id}): $${amount} for year ${year}`,
      )

      const success = await db.setYearlyTarget(selectedRep.id, year, amount)
      if (success) {
        setIsTargetDialogOpen(false)
        await loadTargetData()

        toast.success(`تم تحديد الهدف السنوي بنجاح: $${amount.toFixed(2)} - Salim Alghoul System`)

        await sendPushNotification(
          "تم تحديث الهدف السنوي",
          `تم تحديد هدفك السنوي الجديد: $${amount.toFixed(2)}`,
          "/logo.png",
        )
      } else {
        toast.error("حدث خطأ في تحديد الهدف")
      }
    } catch (error) {
      console.error("[v0] Error setting target:", error)
      toast.error("حدث خطأ في تحديد الهدف")
    }
  }

  const handleAddDeduction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRep) {
      toast.error("يرجى اختيار مندوب أولاً")
      return
    }

    try {
      const amount = Number.parseFloat(deductForm.deduction_amount)

      if (isNaN(amount) || amount <= 0) {
        toast.error("يرجى إدخال مبلغ صحيح للخصم")
        return
      }

      const success = await db.addDeduction(selectedRep.id, year, deductForm.month, amount, deductForm.notes)

      if (success) {
        setDeductForm({
          month: new Date().getMonth() + 1,
          deduction_amount: "",
          notes: "",
        })
        setIsDeductDialogOpen(false)
        await loadTargetData()
        toast.success(`تم إضافة الخصم بنجاح: $${amount.toFixed(2)} - Salim Alghoul System`)
      } else {
        toast.error("حدث خطأ في إضافة الخصم - تحقق من الاتصال بقاعدة البيانات")
      }
    } catch (error) {
      console.error("[v0] Error adding deduction:", error)
      toast.error("حدث خطأ في إضافة الخصم")
    }
  }

  const handleResetDeductions = async () => {
    if (!selectedRep) return

    if (
      !confirm(
        `إعادة تعيين جميع الخصومات لـ ${selectedRep.full_name} في ${year}؟ سيتم مسح جميع الخصومات وإعادة تعيين الهدف إلى $0.00.`,
      )
    ) {
      return
    }

    try {
      await db.resetYearlyTarget(selectedRep.id, year)
      await loadTargetData()
      toast.success("تم إعادة تعيين الخصومات بنجاح - Salim Alghoul System")
    } catch (error) {
      console.error("[v0] Error resetting deductions:", error)
      toast.error("حدث خطأ في إعادة التعيين")
    }
  }

  const handleDeleteDeduction = async (deductionId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الخصم؟")) return

    try {
      await db.deleteDeduction(deductionId)
      await loadTargetData()
      toast.success("تم حذف الخصم بنجاح - Salim Alghoul System")
    } catch (error) {
      console.error("[v0] Error deleting deduction:", error)
      toast.error("حدث خطأ في حذف الخصم")
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }

  const totalDeductions = deductions.reduce((sum, d) => sum + (d.deduction_amount || 0), 0)
  const targetAmount = target?.yearly_target || (target as any)?.target_amount || 0
  const remainingTarget = targetAmount - totalDeductions

  const months = [
    "يناير",
    "فبراير",
    "مارس",
    "أبريل",
    "مايو",
    "يونيو",
    "يوليو",
    "أغسطس",
    "سبتمبر",
    "أكتوبر",
    "نوفمبر",
    "ديسمبر",
  ]

  if (!mounted) {
    return <div className="p-4 text-center">جاري التحميل...</div>
  }

  return (
    <div className="space-y-6 p-4">
      {/* Rep Selection */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[200px]">
          <Label>اختر المندوب</Label>
          <select
            className="w-full mt-1 p-2 border rounded-md bg-background"
            value={selectedRep?.id || ""}
            onChange={(e) => {
              const rep = reps.find((r) => r.id === e.target.value)
              setSelectedRep(rep || null)
            }}
          >
            {reps.map((rep) => (
              <option key={rep.id} value={rep.id}>
                {rep.full_name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-32">
          <Label>السنة</Label>
          <Input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} min={2020} max={2050} />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">الهدف السنوي</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{formatCurrency(targetAmount)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">إجمالي الخصومات</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{formatCurrency(totalDeductions)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">المتبقي</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${remainingTarget >= 0 ? "text-green-600" : "text-red-600"}`}>
              {formatCurrency(remainingTarget)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <Dialog open={isTargetDialogOpen} onOpenChange={setIsTargetDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <DollarSign className="h-4 w-4 mr-2" />
              تحديد الهدف
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تحديد الهدف السنوي</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSetTarget} className="space-y-4">
              <div>
                <Label>مبلغ الهدف ($)</Label>
                <Input
                  type="number"
                  value={targetForm.target_amount}
                  onChange={(e) => setTargetForm({ target_amount: e.target.value })}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  required
                />
              </div>
              <Button type="submit" className="w-full">
                حفظ الهدف
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={isDeductDialogOpen} onOpenChange={setIsDeductDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              إضافة خصم
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>إضافة خصم شهري</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddDeduction} className="space-y-4">
              <div>
                <Label>الشهر</Label>
                <select
                  className="w-full mt-1 p-2 border rounded-md bg-background"
                  value={deductForm.month}
                  onChange={(e) => setDeductForm({ ...deductForm, month: Number(e.target.value) })}
                >
                  {months.map((month, index) => (
                    <option key={index} value={index + 1}>
                      {month}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>مبلغ الخصم ($)</Label>
                <Input
                  type="number"
                  value={deductForm.deduction_amount}
                  onChange={(e) => setDeductForm({ ...deductForm, deduction_amount: e.target.value })}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  required
                />
              </div>
              <div>
                <Label>ملاحظات (اختياري)</Label>
                <Input
                  value={deductForm.notes}
                  onChange={(e) => setDeductForm({ ...deductForm, notes: e.target.value })}
                  placeholder="سبب الخصم..."
                />
              </div>
              <Button type="submit" className="w-full">
                إضافة الخصم
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        <Button variant="destructive" onClick={handleResetDeductions}>
          <RotateCcw className="h-4 w-4 mr-2" />
          إعادة تعيين
        </Button>
      </div>

      {/* Deductions Table */}
      {loading ? (
        <div className="text-center py-8">جاري التحميل...</div>
      ) : deductions.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>سجل الخصومات</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-right p-2">الشهر</th>
                    <th className="text-right p-2">المبلغ</th>
                    <th className="text-right p-2">ملاحظات</th>
                    <th className="text-right p-2">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {deductions.map((deduction) => (
                    <tr key={deduction.id} className="border-b">
                      <td className="p-2">
                        {typeof deduction.month === "number" ? months[deduction.month - 1] : deduction.month}
                      </td>
                      <td className="p-2">{formatCurrency(deduction.deduction_amount || 0)}</td>
                      <td className="p-2">{deduction.notes || "-"}</td>
                      <td className="p-2">
                        <Button variant="destructive" size="sm" onClick={() => handleDeleteDeduction(deduction.id)}>
                          حذف
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">لا توجد خصومات مسجلة لهذه السنة</CardContent>
        </Card>
      )}
    </div>
  )
}
