"use client"

import { useState, useCallback, useMemo, memo, startTransition } from "react"
import useSWR from "swr"
import { db, type Order, type User as SalesRep, type OrderItem } from "@/lib/database"
import { useGlobalUsers } from "@/lib/data-cache"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Bell,
  CheckCircle2,
  Package,
  Calendar,
  DollarSign,
  Trash2,
  X,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Users,
  Printer,
  Clock,
} from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAuth } from "@/lib/auth-context"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LazyImageGrid } from "@/components/ui/lazy-image"

type OrderWithRep = Order & {
  sales_rep?: SalesRep
}

const showBrandedToast = {
  success: (message: string) => {
    toast.success(`${message} - Salim Alghoul System`)
  },
  error: (message: string) => {
    toast.error(`${message} - Salim Alghoul System`)
  },
}

const ORDERS_PER_PAGE = 15

// Skeleton loader
const OrderSkeleton = memo(function OrderSkeleton() {
  return (
    <Card className="animate-pulse">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-5 h-5 bg-muted rounded mt-1" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-40 bg-muted rounded" />
            <div className="h-4 w-32 bg-muted rounded" />
            <div className="flex gap-2">
              <div className="h-4 w-24 bg-muted rounded" />
              <div className="h-4 w-20 bg-muted rounded" />
            </div>
          </div>
        </div>
        <div className="h-9 w-full bg-muted rounded mt-3" />
      </CardContent>
    </Card>
  )
})

export function OrdersManagementView() {
  const { user } = useAuth()
  
  // Use global users cache - shared across all components
  const { users } = useGlobalUsers()
  
  const [selectedOrder, setSelectedOrder] = useState<OrderWithRep | null>(null)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [orderDetailsLoading, setOrderDetailsLoading] = useState(false)
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null)
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set())
  const [actionInProgress, setActionInProgress] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<"pending" | "printed">("pending")
  const [pendingPage, setPendingPage] = useState(1)
  const [printedPage, setPrintedPage] = useState(1)
  const [selectedRepId, setSelectedRepId] = useState<string>("all")

  // Fetch pending orders with server-side pagination
  const pendingKey = useMemo(() => 
    `admin-orders-pending-${pendingPage}-${selectedRepId}`,
    [pendingPage, selectedRepId]
  )
  
  const { data: pendingData, isLoading: pendingLoading, mutate: mutatePending } = useSWR(
    pendingKey,
    () => db.getOrdersPaginated({
      status: ["pending"],
      page: pendingPage,
      pageSize: ORDERS_PER_PAGE,
      salesRepId: selectedRepId !== "all" ? selectedRepId : undefined,
    }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    }
  )

  // Fetch printed orders with server-side pagination
  const printedKey = useMemo(() => 
    `admin-orders-printed-${printedPage}-${selectedRepId}`,
    [printedPage, selectedRepId]
  )
  
  const { data: printedData, isLoading: printedLoading, mutate: mutatePrinted } = useSWR(
    printedKey,
    () => db.getOrdersPaginated({
      status: ["printed"],
      page: printedPage,
      pageSize: ORDERS_PER_PAGE,
      salesRepId: selectedRepId !== "all" ? selectedRepId : undefined,
    }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    }
  )

  // Map orders with sales rep info
  const pendingOrders = useMemo(() => {
    if (!pendingData?.orders) return []
    return pendingData.orders.map((order) => ({
      ...order,
      sales_rep: users.find((u) => u.id === order.sales_rep_id),
    }))
  }, [pendingData?.orders, users])

  const printedOrders = useMemo(() => {
    if (!printedData?.orders) return []
    return printedData.orders.map((order) => ({
      ...order,
      sales_rep: users.find((u) => u.id === order.sales_rep_id),
    }))
  }, [printedData?.orders, users])

  const pendingCount = pendingData?.totalCount ?? 0
  const printedCount = printedData?.totalCount ?? 0
  const isLoading = pendingLoading || printedLoading
  const isValidating = false

  const refreshOrders = useCallback(() => {
    mutatePending()
    mutatePrinted()
  }, [mutatePending, mutatePrinted])

  // Sales reps list for filter dropdown
  const salesReps = useMemo(() => {
    return users.filter((u) => u.role === "sales_rep")
  }, [users])

  // Server-side pagination - data is already paginated
  const totalPendingPages = Math.ceil(pendingCount / ORDERS_PER_PAGE)
  const totalPrintedPages = Math.ceil(printedCount / ORDERS_PER_PAGE)

  const toggleOrderSelection = useCallback((orderId: string) => {
    setSelectedOrders((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(orderId)) {
        newSet.delete(orderId)
      } else {
        newSet.add(orderId)
      }
      return newSet
    })
  }, [])

  const selectAllOrders = useCallback(
    (ordersList: OrderWithRep[]) => {
      const allSelected = ordersList.every((o) => selectedOrders.has(o.id))
      if (allSelected) {
        setSelectedOrders((prev) => {
          const newSet = new Set(prev)
          ordersList.forEach((o) => newSet.delete(o.id))
          return newSet
        })
      } else {
        setSelectedOrders((prev) => {
          const newSet = new Set(prev)
          ordersList.forEach((o) => newSet.add(o.id))
          return newSet
        })
      }
    },
    [selectedOrders],
  )

  const handleMarkAsPrinted = async (order: OrderWithRep) => {
    try {
      setActionInProgress(order.id)
      await db.updateOrder(order.id, { status: "printed" })
      await db.addNotification({
        user_id: order.sales_rep_id,
        message: `تمت طباعة طلبيتك للعميل: ${order.customer_name}`,
        type: "order_printed",
        is_read: false,
        related_order_id: order.id,
      })
      await refreshOrders()
      showBrandedToast.success("تمت الطباعة بنجاح - تم إرسال إشعار للمندوب")
    } catch (error) {
      console.error("Error marking order as printed:", error)
      showBrandedToast.error("حدث خطأ أثناء تحديث الطلب")
    } finally {
      setActionInProgress(null)
    }
  }

  const deleteOrder = useCallback((orderId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذه الطلبية؟")) return
    
    // Set loading state immediately for instant visual feedback
    setActionInProgress(orderId)
    
    // Defer the heavy database operation to not block UI thread
    requestAnimationFrame(() => {
      db.updateOrder(orderId, { status: "deleted" })
        .then(() => refreshOrders())
        .then(() => {
          startTransition(() => {
            showBrandedToast.success("تم حذف الطلبية بنجاح")
            setActionInProgress(null)
          })
        })
        .catch((error) => {
          console.error("Error deleting order:", error)
          showBrandedToast.error("حدث خطأ أثناء حذف الطلبية")
          setActionInProgress(null)
        })
    })
  }, [refreshOrders])

  const bulkDeleteOrders = useCallback(() => {
    if (selectedOrders.size === 0) return
    if (!confirm(`هل أنت متأكد من حذف ${selectedOrders.size} طلبية؟`)) return
    
    const count = selectedOrders.size
    const ordersToDelete = [...selectedOrders]
    
    // Clear selection immediately for instant feedback
    setSelectedOrders(new Set())
    
    // Defer the heavy database operations to not block UI thread
    requestAnimationFrame(() => {
      Promise.all(ordersToDelete.map(orderId => db.updateOrder(orderId, { status: "deleted" })))
        .then(() => refreshOrders())
        .then(() => {
          startTransition(() => {
            showBrandedToast.success(`تم حذف ${count} طلبية بنجاح`)
          })
        })
        .catch((error) => {
          console.error("Error bulk deleting orders:", error)
          showBrandedToast.error("حدث خطأ أثناء حذف الطلبيات")
        })
    })
  }, [selectedOrders, refreshOrders])

  const viewOrderDetails = useCallback((order: OrderWithRep) => {
    // Immediately show modal with basic order info - no blocking
    setSelectedOrder(order)
    setOrderItems([])
    setOrderDetailsLoading(true)
    
    // Defer data fetching to not block UI thread
    requestAnimationFrame(() => {
      Promise.all([
        db.getOrderItems(order.id),
        db.getOrderWithDetails(order.id)
      ]).then(([items, fullOrder]) => {
        startTransition(() => {
          setOrderItems(items)
          if (fullOrder) {
            setSelectedOrder({
              ...fullOrder,
              sales_rep: order.sales_rep,
            })
          }
          setOrderDetailsLoading(false)
        })
      }).catch((error) => {
        console.error("Error loading order items:", error)
        setOrderDetailsLoading(false)
      })
    })
  }, [])

  const PaginationControls = ({
    currentPage,
    totalPages,
    onPageChange,
    totalItems,
  }: {
    currentPage: number
    totalPages: number
    onPageChange: (page: number) => void
    totalItems: number
  }) => {
    if (totalPages <= 1) return null

    return (
      <div className="flex items-center justify-between border-t pt-4 mt-4">
        <span className="text-sm text-muted-foreground">
          صفحة {currentPage} من {totalPages} (إجمالي: {totalItems})
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            <ChevronRight className="h-4 w-4" />
            السابق
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            التالي
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>
    )
  }

  const OrderCard = ({ order, isPending }: { order: OrderWithRep; isPending: boolean }) => (
    <Card
      key={order.id}
      className={`transition-shadow hover:shadow-lg ${
        isPending
          ? "border-amber-300 bg-amber-50/50 dark:bg-amber-950/20"
          : "border-green-300 bg-green-50/50 dark:bg-green-950/20"
      } ${selectedOrders.has(order.id) ? "ring-2 ring-primary" : ""}`}
    >
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <Checkbox
                checked={selectedOrders.has(order.id)}
                onCheckedChange={() => toggleOrderSelection(order.id)}
                className="mt-1"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-semibold">{order.customer_name}</h4>
                  {isPending ? (
                    <Badge className="bg-amber-500 text-white">
                      <Clock className="ml-1 h-3 w-3" />
                      قيد الانتظار
                    </Badge>
                  ) : (
                    <Badge className="bg-green-600 text-white">
                      <Printer className="ml-1 h-3 w-3" />
                      مطبوعة
                    </Badge>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Package className="h-3 w-3" />
                    {order.sales_rep?.full_name || order.sales_rep?.username || "مندوب"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {new Date(order.created_at).toLocaleDateString("ar")}
                  </span>
                  {order.total > 0 && (
                    <span className="flex items-center gap-1">
                      <DollarSign className="h-3 w-3" />
                      <span className="numeric">{order.total.toFixed(2)} د.ع</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              size="sm"
              onClick={() => viewOrderDetails(order)}
              variant="outline"
              className="flex-1 min-w-[100px]"
            >
              عرض التفاصيل
            </Button>
            {isPending && (
              <Button
                size="sm"
                onClick={() => handleMarkAsPrinted(order)}
                className="flex-1 min-w-[100px] bg-green-600 hover:bg-green-700"
                disabled={actionInProgress === order.id}
              >
                {actionInProgress === order.id ? (
                  <>
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                    جاري...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="ml-2 h-4 w-4" />
                    تمت الطباعة
                  </>
                )}
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => deleteOrder(order.id)}
              variant="destructive"
              className="min-w-[80px]"
              disabled={actionInProgress === order.id}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )

  // Show skeleton loaders for initial load only when no cached data exists
  if (isLoading && !pendingData && !printedData) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">إدارة الطلبيات</h2>
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <OrderSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-xl font-semibold">إدارة الطلبيات</h2>
          <p className="text-sm text-muted-foreground">إجمالي: {pendingCount + printedCount} طلبية</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selectedOrders.size > 0 && (
            <Button size="sm" variant="destructive" onClick={bulkDeleteOrders}>
              <Trash2 className="ml-2 h-4 w-4" />
              حذف ({selectedOrders.size})
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={refreshOrders} disabled={isValidating}>
            <RefreshCw className={`ml-2 h-4 w-4 ${isValidating ? 'animate-spin' : ''}`} />
            {isValidating ? 'جاري التحديث...' : 'تحديث'}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Users className="h-5 w-5 text-muted-foreground" />
        <Select
          value={selectedRepId}
          onValueChange={(value) => {
            setSelectedRepId(value)
            setPendingPage(1)
            setPrintedPage(1)
          }}
        >
          <SelectTrigger className="w-full md:w-[280px]">
            <SelectValue placeholder="اختر المندوب" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع المندوبين</SelectItem>
            {salesReps.map((rep) => (
              <SelectItem key={rep.id} value={rep.id}>
                {rep.full_name || rep.username}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedRepId !== "all" && (
          <Button variant="ghost" size="sm" onClick={() => setSelectedRepId("all")} className="text-muted-foreground">
            <X className="h-4 w-4 ml-1" />
            إلغاء الفلتر
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "pending" | "printed")} className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-auto">
          <TabsTrigger value="pending" className="data-[state=active]:bg-amber-500 data-[state=active]:text-white py-3">
            <Clock className="ml-2 h-4 w-4" />
            معلقة
            <Badge variant="secondary" className="mr-2 bg-amber-100 text-amber-800">
              {pendingCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="printed" className="data-[state=active]:bg-green-600 data-[state=active]:text-white py-3">
            <Printer className="ml-2 h-4 w-4" />
            مطبوعة
            <Badge variant="secondary" className="mr-2 bg-green-100 text-green-800">
              {printedCount}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* Pending Orders Tab */}
        <TabsContent value="pending" className="space-y-4 mt-4">
          {/* Show skeleton loaders on initial load */}
          {pendingLoading && !pendingData ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <OrderSkeleton key={i} />
              ))}
            </div>
          ) : (
            <>
              {pendingOrders.length > 0 && (
                <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/30">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
                        <Bell className="h-5 w-5 animate-pulse text-amber-600" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-amber-900 dark:text-amber-100">طلبيات بانتظار الطباعة</h3>
                        <p className="text-sm text-amber-700 dark:text-amber-300 numeric">
                          لديك {pendingOrders.length} طلبية جديدة
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {pendingOrders.length > 0 && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
                  <Checkbox
                    checked={pendingOrders.every((o) => selectedOrders.has(o.id))}
                    onCheckedChange={() => selectAllOrders(pendingOrders)}
                  />
                  <span className="text-sm font-medium">تحديد الكل في هذه الصفحة ({pendingOrders.length})</span>
                </div>
              )}

              <div className="space-y-3">
                {pendingCount === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center py-8">
                      <CheckCircle2 className="mb-2 h-10 w-10 text-green-500" />
                      <p className="text-sm text-muted-foreground">
                        {selectedRepId !== "all" ? "لا توجد نتائج للبحث" : "لا توجد طلبيات معلقة"}
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  pendingOrders.map((order) => <OrderCard key={order.id} order={order} isPending={true} />)
                )}
              </div>
            </>
          )}

          <PaginationControls
            currentPage={pendingPage}
            totalPages={totalPendingPages}
            onPageChange={setPendingPage}
            totalItems={pendingCount}
          />
        </TabsContent>

        {/* Printed Orders Tab */}
        <TabsContent value="printed" className="space-y-4 mt-4">
          {/* Show skeleton loaders on initial load */}
          {printedLoading && !printedData ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <OrderSkeleton key={i} />
              ))}
            </div>
          ) : (
            <>
              {printedOrders.length > 0 && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
                  <Checkbox
                    checked={printedOrders.every((o) => selectedOrders.has(o.id))}
                    onCheckedChange={() => selectAllOrders(printedOrders)}
                  />
                  <span className="text-sm font-medium">تحديد الكل في هذه الصفحة ({printedOrders.length})</span>
                </div>
              )}

              <div className="space-y-3">
                {printedCount === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center py-8">
                      <Printer className="mb-2 h-10 w-10 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        {selectedRepId !== "all" ? "لا توجد نتائج للبحث" : "لا توجد طلبيات مطبوعة"}
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  printedOrders.map((order) => <OrderCard key={order.id} order={order} isPending={false} />)
                )}
              </div>
            </>
          )}

          <PaginationControls
            currentPage={printedPage}
            totalPages={totalPrintedPages}
            onPageChange={setPrintedPage}
            totalItems={printedCount}
          />
        </TabsContent>
      </Tabs>

      {/* Order Details Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>تفاصيل الطلبية</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">العميل</p>
                  <p className="font-medium">{selectedOrder.customer_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">المندوب</p>
                  <p className="font-medium">
                    {selectedOrder.sales_rep?.full_name || selectedOrder.sales_rep?.username || "غير محدد"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">التاريخ</p>
                  <p className="font-medium">{new Date(selectedOrder.created_at).toLocaleString("ar")}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">الحالة</p>
                  <Badge className={selectedOrder.status === "printed" ? "bg-green-600" : "bg-amber-500"}>
                    {selectedOrder.status === "printed" ? "مطبوعة" : "قيد الانتظار"}
                  </Badge>
                </div>
              </div>

              {selectedOrder.text_order && (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">الطلب النصي</p>
                  <Card>
                    <CardContent className="p-3 whitespace-pre-wrap text-sm">{selectedOrder.text_order}</CardContent>
                  </Card>
                </div>
              )}

{orderDetailsLoading ? (
  <div className="flex items-center justify-center py-4">
    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
    <span className="mr-2 text-sm text-muted-foreground">جاري تحميل التفاصيل...</span>
  </div>
) : orderItems.length > 0 && (
  <div>
  <p className="text-sm text-muted-foreground mb-2">الأصناف / المنتجات</p>
  <div className="space-y-2">
  {orderItems.map((item) => (
                      <Card key={item.id} className="border-l-4 border-l-blue-500">
                        <CardContent className="p-3">
                          <div className="flex justify-between items-start gap-2">
                            <div className="flex-1">
                              <p className="font-semibold">{item.product_name}</p>
                              {item.sku && (
                                <p className="text-xs text-muted-foreground">رمز الصنف: {item.sku}</p>
                              )}
                              {item.group && (
                                <p className="text-xs text-muted-foreground">المجموعة: {item.group}</p>
                              )}
                            </div>
                            <div className="text-sm text-right">
                              <div className="font-semibold numeric">{item.quantity} × {item.price.toFixed(2)} د.ع</div>
                              {item.price > 0 && (
                                <div className="text-xs text-muted-foreground numeric">الإجمالي: {(item.quantity * item.price).toFixed(2)} د.ع</div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {selectedOrder.images && selectedOrder.images.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">
                      الصور ({selectedOrder.images.length})
                    </p>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        if (confirm("هل أنت متأكد من حذف جميع الصور؟")) {
                          // Clear images from order
                          if (selectedOrder) {
                            setSelectedOrder({
                              ...selectedOrder,
                              images: [],
                            })
                          }
                        }
                      }}
                    >
                      <Trash2 className="h-3 w-3 ml-1" />
                      مسح الصور
                    </Button>
                  </div>
                  <LazyImageGrid
                    images={selectedOrder.images}
                    onImageClick={(img) => setFullScreenImage(img)}
                    maxVisible={4}
                  />
                </div>
              )}

              {selectedOrder.total > 0 && (
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">الإجمالي</span>
                    <span className="text-lg font-bold numeric">{selectedOrder.total.toFixed(2)} د.ع</span>
                  </div>
                </div>
              )}

              {selectedOrder.status === "pending" && (
                <div className="flex gap-2 pt-4">
                  <Button
                    onClick={() => {
                      handleMarkAsPrinted(selectedOrder)
                      setSelectedOrder(null)
                    }}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    <CheckCircle2 className="ml-2 h-4 w-4" />
                    تمت الطباعة
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Full Screen Image Dialog */}
      <Dialog open={!!fullScreenImage} onOpenChange={() => setFullScreenImage(null)}>
        <DialogContent className="max-w-4xl p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>عرض الصورة</DialogTitle>
          </DialogHeader>
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 z-10 bg-black/50 text-white hover:bg-black/70"
            onClick={() => setFullScreenImage(null)}
          >
            <X className="h-4 w-4" />
          </Button>
          {fullScreenImage && (
            <img src={fullScreenImage || "/placeholder.svg"} alt="صورة مكبرة" className="w-full h-auto rounded-lg" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
