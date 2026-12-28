"use client"

import { useState, useEffect } from "react"
import { db, type User, type Advance, type AdvancePayment } from "@/lib/database"
import { isDentalCenterAccount } from "@/lib/dental-center"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Plus,
  Wallet,
  CreditCard,
  Calendar,
  UserIcon,
  Trash2,
  History,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Banknote,
} from "lucide-react"
import { toast } from "sonner"

export function ManageAdvancesView() {
  const [users, setUsers] = useState<User[]>([])
  const [advances, setAdvances] = useState<Advance[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string>("all") // Updated default value to "all"
  const [loading, setLoading] = useState(true)

  // Dialog states
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const [showHistoryDialog, setShowHistoryDialog] = useState(false)

  // Form states
  const [newAdvance, setNewAdvance] = useState({
    user_id: "",
    amount: "",
    monthly_deduction: "",
    notes: "",
  })
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentNotes, setPaymentNotes] = useState("")
  const [selectedAdvance, setSelectedAdvance] = useState<Advance | null>(null)
  const [payments, setPayments] = useState<AdvancePayment[]>([])

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (selectedUserId === "all") {
      loadAllAdvances()
    } else {
      loadAdvances()
    }
  }, [selectedUserId])

  const loadData = async () => {
    setLoading(true)
    try {
      const allUsers = await db.getUsers()
      setUsers(allUsers.filter((u) => u.role === "sales_rep" && u.is_active && !isDentalCenterAccount(u)))
      await loadAllAdvances()
    } catch (error) {
      console.error("Error loading data:", error)
      toast.error("حدث خطأ في تحميل البيانات")
    } finally {
      setLoading(false)
    }
  }

  const loadAllAdvances = async () => {
    const allAdvances = await db.getAdvances()
    setAdvances(allAdvances)
  }

  const loadAdvances = async () => {
    if (selectedUserId !== "all") {
      const userAdvances = await db.getAdvancesByUser(selectedUserId)
      setAdvances(userAdvances)
    }
  }

  const handleAddAdvance = async () => {
    if (!newAdvance.user_id || !newAdvance.amount || !newAdvance.monthly_deduction) {
      toast.error("يرجى ملء جميع الحقول المطلوبة")
      return
    }

    // Check if user already has an active advance
    const existingAdvance = await db.getActiveAdvance(newAdvance.user_id)
    if (existingAdvance) {
      toast.error("هذا المندوب لديه سلفة نشطة بالفعل. يرجى إنهاءها أولاً.")
      return
    }

    const result = await db.addAdvance({
      user_id: newAdvance.user_id,
      amount: Number.parseFloat(newAdvance.amount),
      monthly_deduction: Number.parseFloat(newAdvance.monthly_deduction),
      notes: newAdvance.notes || undefined,
    })

    if (result) {
      toast.success("تم إضافة السلفة بنجاح")
      setShowAddDialog(false)
      setNewAdvance({ user_id: "", amount: "", monthly_deduction: "", notes: "" })
      loadAllAdvances()
    } else {
      toast.error("حدث خطأ في إضافة السلفة")
    }
  }

  const handleAddPayment = async () => {
    if (!selectedAdvance || !paymentAmount) {
      toast.error("يرجى إدخال مبلغ القسط")
      return
    }

    const amount = Number.parseFloat(paymentAmount)
    if (amount <= 0) {
      toast.error("يرجى إدخال مبلغ صحيح")
      return
    }

    const result = await db.addAdvancePayment(selectedAdvance.id, amount, paymentNotes || undefined)

    if (result) {
      toast.success("تم تسجيل القسط بنجاح")
      setShowPaymentDialog(false)
      setPaymentAmount("")
      setPaymentNotes("")
      setSelectedAdvance(null)
      loadAllAdvances()
    } else {
      toast.error("حدث خطأ في تسجيل القسط")
    }
  }

  const handleCancelAdvance = async (advance: Advance) => {
    if (!confirm("هل أنت متأكد من إلغاء هذه السلفة؟")) return

    const result = await db.cancelAdvance(advance.id)
    if (result) {
      toast.success("تم إلغاء السلفة")
      loadAllAdvances()
    } else {
      toast.error("حدث خطأ في إلغاء السلفة")
    }
  }

  const handleViewHistory = async (advance: Advance) => {
    setSelectedAdvance(advance)
    const advancePayments = await db.getAdvancePayments(advance.id)
    setPayments(advancePayments)
    setShowHistoryDialog(true)
  }

  const handleDeletePayment = async (paymentId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا القسط؟")) return

    const result = await db.deleteAdvancePayment(paymentId)
    if (result) {
      toast.success("تم حذف القسط")
      if (selectedAdvance) {
        const updatedPayments = await db.getAdvancePayments(selectedAdvance.id)
        setPayments(updatedPayments)
      }
      loadAllAdvances()
    } else {
      toast.error("حدث خطأ في حذف القسط")
    }
  }

  const getUserName = (userId: string) => {
    const user = users.find((u) => u.id === userId)
    return user?.full_name || "غير معروف"
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge variant="warning">نشطة</Badge>
      case "completed":
        return <Badge variant="success">مكتملة</Badge>
      case "cancelled":
        return <Badge variant="destructive">ملغاة</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US").format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">جاري التحميل...</p>
      </div>
    )
  }

  // Calculate totals
  const activeAdvances = advances.filter((a) => a.status === "active")
  const totalActiveAmount = activeAdvances.reduce((sum, a) => sum + a.remaining_amount, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" />
            إدارة السلف
          </h2>
          <p className="text-muted-foreground text-sm mt-1">إدارة سلف المندوبين وأقساطهم الشهرية</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          إضافة سلفة جديدة
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-500 rounded-lg">
                <AlertCircle className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">سلف نشطة</p>
                <p className="text-2xl font-bold text-orange-600">{activeAdvances.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-500 rounded-lg">
                <Banknote className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">إجمالي المتبقي</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(totalActiveAmount)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">سلف مكتملة</p>
                <p className="text-2xl font-bold text-green-600">
                  {advances.filter((a) => a.status === "completed").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <Label className="whitespace-nowrap">فلترة حسب المندوب:</Label>
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="w-full sm:w-[250px]">
                <SelectValue placeholder="جميع المندوبين" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع المندوبين</SelectItem> // Updated value to "all"
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedUserId !== "all" && ( // Updated condition to check for "all"
              <Button variant="outline" size="sm" onClick={() => setSelectedUserId("all")}>
                إلغاء الفلتر
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Advances Table */}
      <Card>
        <CardHeader>
          <CardTitle>قائمة السلف</CardTitle>
          <CardDescription>جميع السلف المسجلة في النظام</CardDescription>
        </CardHeader>
        <CardContent>
          {advances.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>لا توجد سلف مسجلة</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المندوب</TableHead>
                    <TableHead>مبلغ السلفة</TableHead>
                    <TableHead>القسط الشهري</TableHead>
                    <TableHead>المدفوع</TableHead>
                    <TableHead>المتبقي</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>التاريخ</TableHead>
                    <TableHead>الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {advances.map((advance) => (
                    <TableRow key={advance.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <UserIcon className="h-4 w-4 text-muted-foreground" />
                          {getUserName(advance.user_id)}
                        </div>
                      </TableCell>
                      <TableCell>{formatCurrency(advance.amount)}</TableCell>
                      <TableCell>{formatCurrency(advance.monthly_deduction)}</TableCell>
                      <TableCell className="text-green-600">{formatCurrency(advance.total_paid)}</TableCell>
                      <TableCell className="text-red-600 font-semibold">
                        {formatCurrency(advance.remaining_amount)}
                      </TableCell>
                      <TableCell>{getStatusBadge(advance.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {advance.created_at ? formatDate(advance.created_at) : "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {advance.status === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1 bg-transparent"
                              onClick={() => {
                                setSelectedAdvance(advance)
                                setPaymentAmount(advance.monthly_deduction.toString())
                                setShowPaymentDialog(true)
                              }}
                            >
                              <CreditCard className="h-3 w-3" />
                              دفع قسط
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => handleViewHistory(advance)}>
                            <History className="h-4 w-4" />
                          </Button>
                          {advance.status === "active" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleCancelAdvance(advance)}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Advance Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              إضافة سلفة جديدة
            </DialogTitle>
            <DialogDescription>أدخل بيانات السلفة الجديدة للمندوب</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>المندوب *</Label>
              <Select
                value={newAdvance.user_id}
                onValueChange={(value) => setNewAdvance({ ...newAdvance, user_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر المندوب" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>مبلغ السلفة *</Label>
              <Input
                type="number"
                placeholder="مثال: 1000000"
                value={newAdvance.amount}
                onChange={(e) => setNewAdvance({ ...newAdvance, amount: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>القسط الشهري *</Label>
              <Input
                type="number"
                placeholder="مثال: 100000"
                value={newAdvance.monthly_deduction}
                onChange={(e) => setNewAdvance({ ...newAdvance, monthly_deduction: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>ملاحظات</Label>
              <Textarea
                placeholder="ملاحظات إضافية (اختياري)"
                value={newAdvance.notes}
                onChange={(e) => setNewAdvance({ ...newAdvance, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              إلغاء
            </Button>
            <Button onClick={handleAddAdvance}>إضافة السلفة</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              تسجيل قسط
            </DialogTitle>
            <DialogDescription>
              {selectedAdvance && (
                <span>
                  المندوب: {getUserName(selectedAdvance.user_id)} | المتبقي:{" "}
                  {formatCurrency(selectedAdvance.remaining_amount)}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>مبلغ القسط *</Label>
              <Input
                type="number"
                placeholder="أدخل مبلغ القسط"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>ملاحظات</Label>
              <Textarea
                placeholder="ملاحظات إضافية (اختياري)"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowPaymentDialog(false)}>
              إلغاء
            </Button>
            <Button onClick={handleAddPayment}>تسجيل القسط</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment History Dialog */}
      <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              سجل الأقساط
            </DialogTitle>
            <DialogDescription>
              {selectedAdvance && (
                <span>
                  المندوب: {getUserName(selectedAdvance.user_id)} | السلفة: {formatCurrency(selectedAdvance.amount)}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {payments.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>لا توجد أقساط مسجلة</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {payments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg">
                    <div>
                      <p className="font-semibold text-green-600">{formatCurrency(payment.amount)}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(payment.payment_date)}</p>
                      {payment.notes && <p className="text-xs text-muted-foreground mt-1">{payment.notes}</p>}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => handleDeletePayment(payment.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowHistoryDialog(false)}>
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
