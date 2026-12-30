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
import { ImageLightbox } from "@/components/ui/image-lightbox"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { formatOrderDate, formatOrderDateTime } from "@/lib/format-date"
import { deleteUnusedOrderImages, getOrderImagesForOrders } from "@/lib/order-image-upload"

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

  useHistoryOverlay(selectedOrder !== null, () => setSelectedOrder(null), "admin-order-details")
  useHistoryOverlay(fullScreenImage !== null, () => setFullScreenImage(null), "admin-order-image")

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
      void (async () => {
        try {
          const orderImages = await getOrderImagesForOrders([orderId])
          await db.updateOrder(orderId, { status: "deleted" })
          await refreshOrders()
          // Soft-deleted orders keep their images column, so ignore this order
          // when checking whether another order still references each path.
          void deleteUnusedOrderImages(orderImages, { ignoreOrderIds: [orderId] })
          startTransition(() => {
            showBrandedToast.success("تم حذف الطلبية بنجاح")
            setActionInProgress(null)
          })
        } catch (error) {
          console.error("Error deleting order:", error)
          showBrandedToast.error("حدث خطأ أثناء حذف الطلبية")
          setActionInProgress(null)
        }
      })()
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
      void (async () => {
        try {
          const orderImages = await getOrderImagesForOrders(ordersToDelete)
          await Promise.all(ordersToDelete.map((orderId) => db.updateOrder(orderId, { status: "deleted" })))
          await refreshOrders()
          void deleteUnusedOrderImages(orderImages, { ignoreOrderIds: ordersToDelete })
          startTransition(() => {
            showBrandedToast.success(`تم حذف ${count} طلبية بنجاح`)
          })
        } catch (error) {
          console.error("Error bulk deleting orders:", error)
          showBrandedToast.error("حدث خطأ أثناء حذف الطلبيات")
        }
      })()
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
                    <Badge variant="warning">
                      <Clock className="ml-1 h-3 w-3" />
                      قيد الانتظار
                    </Badge>
                  ) : (
                    <Badge variant="success">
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
                    <span className="numeric">{formatOrderDate(order.created_at)}</span>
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
                className="flex-1 min-w-[100px] bg-[#292E81] hover:bg-[#292E81]/90 text-white rounded-xl"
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
      {/* Navy Foramen gradient summary hero card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-l from-[#141A52] via-[#292E81] to-[#0B7FAD] p-5 text-white shadow-[0_12px_32px_-12px_rgba(20,26,82,0.45)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full bg-[#00B0F0]/25 blur-2xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#64D2FF]" aria-hidden="true" />
              {activeTab === "pending" ? "عرض: الطلبيات المعلقة" : "عرض: الطلبيات المطبوعة"}
            </div>
            <h2 className="text-xl font-extrabold tracking-tight !text-white sm:text-2xl">إدارة الطلبيات</h2>
            <p className="text-xs font-medium text-white/80 sm:text-sm">
              {selectedRepId === "all"
                ? "جميع المندوبين — متابعة فورية لحالة الطلبيات"
                : `مصفّى حسب: ${salesReps.find((r) => r.id === selectedRepId)?.full_name || salesReps.find((r) => r.id === selectedRepId)?.username || "مندوب"}`}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md">
            <div className="text-end">
              <p className="text-[11px] font-semibold text-white/80">إجمالي الطلبيات</p>
              <p className="numeric text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                {pendingCount + printedCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Unified filter & refresh toolbar */}
      <div className="rounded-2xl border border-border/90 bg-card/95 p-3 shadow-sm backdrop-blur-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Users className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <Select
              value={selectedRepId}
              onValueChange={(value) => {
                setSelectedRepId(value)
                setPendingPage(1)
                setPrintedPage(1)
              }}
            >
              <SelectTrigger className="h-10 min-w-[180px] flex-1 rounded-xl border-border/90 bg-background sm:max-w-[280px]">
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
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedRepId("all")}
                className="h-10 rounded-xl text-muted-foreground hover:text-foreground"
              >
                <X className="ml-1 h-4 w-4" />
                إلغاء الفلتر
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedOrders.size > 0 && (
              <Button size="sm" variant="destructive" onClick={bulkDeleteOrders} className="h-10 rounded-xl px-4">
                <Trash2 className="ml-2 h-4 w-4" />
                حذف ({selectedOrders.size})
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={refreshOrders}
              disabled={isValidating}
              className="h-10 rounded-xl border-border/90 bg-background px-4 font-semibold"
            >
              <RefreshCw className={`ml-2 h-4 w-4 ${isValidating ? "animate-spin" : ""}`} />
              {isValidating ? "جاري التحديث..." : "تحديث"}
            </Button>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "pending" | "printed")} className="w-full">
        {/* High-contrast 2-column summary stat cards */}
        <div className="mb-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setActiveTab("pending")}
            className={`flex items-center justify-between rounded-2xl border p-4 text-start transition-all duration-200 ${
              activeTab === "pending"
                ? "border-amber-400 bg-amber-50/80 shadow-[0_8px_22px_-12px_rgba(217,119,6,0.45)] ring-1 ring-amber-300/70 dark:border-amber-500/50 dark:bg-amber-950/35"
                : "border-amber-200/80 bg-card hover:border-amber-300 hover:bg-amber-50/40 dark:border-amber-500/25 dark:hover:bg-amber-950/20"
            }`}
          >
            <div>
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300">معلقة</p>
              <p className="numeric mt-1 text-2xl font-extrabold text-[#141A52] dark:text-white">{pendingCount}</p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <Clock className="h-5 w-5" strokeWidth={2.2} />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("printed")}
            className={`flex items-center justify-between rounded-2xl border p-4 text-start transition-all duration-200 ${
              activeTab === "printed"
                ? "border-emerald-400 bg-emerald-50/80 shadow-[0_8px_22px_-12px_rgba(5,150,105,0.45)] ring-1 ring-emerald-300/70 dark:border-emerald-500/50 dark:bg-emerald-950/35"
                : "border-emerald-200/80 bg-card hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-emerald-500/25 dark:hover:bg-emerald-950/20"
            }`}
          >
            <div>
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">مطبوعة</p>
              <p className="numeric mt-1 text-2xl font-extrabold text-[#141A52] dark:text-white">{printedCount}</p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
              <Printer className="h-5 w-5" strokeWidth={2.2} />
            </div>
          </button>
        </div>

        <TabsList className="grid w-full grid-cols-2 h-auto p-1 bg-muted/70 rounded-2xl border border-border">
          <TabsTrigger
            value="pending"
            className="rounded-xl py-2.5 data-[state=active]:bg-card data-[state=active]:text-accent-strong dark:data-[state=active]:bg-accent/15 dark:data-[state=active]:text-accent-strong data-[state=active]:shadow-sm font-semibold transition-all"
          >
            <Clock className="ml-2 h-4 w-4 text-amber-600" />
            معلقة
            <Badge variant="warning" className="mr-2 numeric">
              {pendingCount}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="printed"
            className="rounded-xl py-2.5 data-[state=active]:bg-card data-[state=active]:text-accent-strong dark:data-[state=active]:bg-accent/15 dark:data-[state=active]:text-accent-strong data-[state=active]:shadow-sm font-semibold transition-all"
          >
            <Printer className="ml-2 h-4 w-4 text-emerald-600" />
            مطبوعة
            <Badge variant="success" className="mr-2 numeric">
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
                <Card className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-2xl shadow-sm">
                  <CardContent className="p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00B0F0]/10 border border-[#00B0F0]/20">
                        <Bell className="h-4 w-4 text-[#00B0F0]" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-[#292E81] dark:text-sky-300 text-sm">طلبيات بانتظار الطباعة</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 numeric">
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
      <Dialog
        open={!!selectedOrder}
        onOpenChange={(open) => {
          if (!open && !fullScreenImage) {
            setSelectedOrder(null)
          }
        }}
      >
        <DialogContent
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
          onPointerDownOutside={(e) => {
            if (fullScreenImage) e.preventDefault()
          }}
          onInteractOutside={(e) => {
            if (fullScreenImage) e.preventDefault()
          }}
          onEscapeKeyDown={(e) => {
            if (fullScreenImage) {
              e.preventDefault()
              setFullScreenImage(null)
            }
          }}
        >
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
                  <p className="font-medium">
                    <span className="numeric">{formatOrderDateTime(selectedOrder.created_at)}</span>
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">الحالة</p>
                  <Badge variant={selectedOrder.status === "printed" ? "success" : "warning"}>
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
  <p className="text-sm text-muted-foreground mb-2">المنتجات</p>
  <div className="space-y-2">
  {orderItems.map((item) => (
                      <Card key={item.id}>
                        <CardContent className="p-3 flex justify-between items-center">
                          <span>{item.product_name}</span>
                          <div className="text-sm">
                            <span className="numeric">{item.quantity} ×</span>
                            <span className="numeric mr-2">{item.price.toFixed(2)} د.ع</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {selectedOrder.images && selectedOrder.images.length > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">
                    الصور ({selectedOrder.images.length})
                  </p>
                  <LazyImageGrid
                    images={selectedOrder.images}
                    onImageClick={(img) => setFullScreenImage(img)}
                    maxVisible={4}
                    enableLightbox={false}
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
                    className="flex-1 bg-[#292E81] hover:bg-[#292E81]/90 text-white rounded-xl"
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
      <ImageLightbox
        isOpen={!!fullScreenImage}
        imageUrl={fullScreenImage}
        onClose={() => setFullScreenImage(null)}
        alt="صورة الطلبية"
      />
    </div>
  )
}
