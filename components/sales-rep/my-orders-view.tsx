"use client"

import { useState, useCallback, useMemo, memo, startTransition } from "react"
import useSWR from "swr"
import { useAuth } from "@/lib/auth-context"
import { db, type Order, type OrderItem } from "@/lib/database"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ShoppingCart, Calendar, DollarSign, Edit, Send, Trash2, RefreshCw, ImageIcon, ChevronLeft, ChevronRight, Lock, Pencil, History } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { LazyImageGrid } from "@/components/ui/lazy-image"
import { ImageLightbox } from "@/components/ui/image-lightbox"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { useToast } from "@/hooks/use-toast"
import { formatOrderDate, formatOrderDateTime } from "@/lib/format-date"
import { deleteUnusedOrderImages, getOrderImagesForOrders } from "@/lib/order-image-upload"
import { useLanguage } from "@/lib/language-context"
import { RepOrderEditForm } from "@/components/sales-rep/rep-order-edit-form"

// Skeleton component for loading state
const OrderSkeleton = memo(function OrderSkeleton() {
  return (
    <Card className="animate-pulse">
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3 flex-1">
              <div className="w-5 h-5 bg-muted rounded mt-1" />
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-32 bg-muted rounded" />
                  <div className="h-5 w-16 bg-muted rounded" />
                </div>
                <div className="flex gap-3">
                  <div className="h-4 w-24 bg-muted rounded" />
                  <div className="h-4 w-20 bg-muted rounded" />
                </div>
              </div>
            </div>
          </div>
          <div className="h-9 w-full bg-muted rounded" />
        </div>
      </CardContent>
    </Card>
  )
})

// Memoized order card component
const OrderCard = memo(function OrderCard({
  order,
  isSelected,
  isSelectable,
  actionInProgress,
  onToggleSelect,
  onViewDetails,
  onDelete,
}: {
  order: Order
  isSelected: boolean
  isSelectable: boolean
  actionInProgress: string | null
  onToggleSelect: (id: string) => void
  onViewDetails: (order: Order) => void
  onDelete: (orderId: string) => void
}) {
  const { t } = useLanguage()
  return (
    <Card className={`hover:shadow-lg transition-shadow ${isSelected ? "ring-2 ring-primary" : ""}`}>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              {isSelectable && (
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggleSelect(order.id)}
                  className="mt-1"
                  aria-label="Select order"
                />
              )}
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{order.customer_name}</h3>
                  {order.status === "draft" ? (
                    <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">
                      مسودة
                    </Badge>
                  ) : order.status === "pending" ? (
                    <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                      قيد الانتظار
                    </Badge>
                  ) : order.status === "printed" ? (
                    <Badge variant="default" className="bg-green-100 text-green-700">
                      جاهزة للاستلام
                    </Badge>
                  ) : (
                    <Badge variant="secondary">ملغية</Badge>
                  )}
                  {order.status === "pending" && (
                    <Badge variant="outline" className="border-emerald-300 text-emerald-700">
                      <Pencil className="ml-1 h-3 w-3" aria-hidden="true" />
                      {t("repOrders.editable")}
                    </Badge>
                  )}
                  {order.status === "printed" && (
                    <Badge variant="outline" className="border-slate-300 text-slate-600">
                      <Lock className="ml-1 h-3 w-3" aria-hidden="true" />
                      {t("repOrders.locked")}
                    </Badge>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    <span className="numeric">{formatOrderDate(order.created_at)}</span>
                  </span>
                  {order.total > 0 && (
                    <span className="flex items-center gap-1 numeric">
                      <DollarSign className="h-3 w-3" />
                      {order.total.toFixed(2)} د.ع
                    </span>
                  )}
                  {order.last_edited_at && (
                    <span className="flex items-center gap-1">
                      <History className="h-3 w-3" />
                      {t("repOrders.lastEdited")}:{" "}
                      <span className="numeric">{formatOrderDateTime(order.last_edited_at)}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onViewDetails(order)}
              className="flex-1"
              disabled={actionInProgress === order.id}
            >
              {(order.status === "draft" || order.status === "pending") && <Edit className="ml-2 h-4 w-4" />}
              {order.status === "draft"
                ? "عرض وتعديل المسودة"
                : order.status === "pending"
                  ? t("repOrders.viewAndEdit")
                  : "عرض التفاصيل"}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(order.id)
              }}
              disabled={actionInProgress === order.id}
              className="px-3"
              title="حذف الطلبية"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
})

const ORDERS_PER_PAGE = 15

export function MyOrdersView() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { t } = useLanguage()
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [isEditingOrder, setIsEditingOrder] = useState(false)
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  const [orderDetailsLoading, setOrderDetailsLoading] = useState(false)
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null)
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set())
  const [actionInProgress, setActionInProgress] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  useHistoryOverlay(selectedOrder !== null, () => setSelectedOrder(null), "my-order-details")
  useHistoryOverlay(fullScreenImage !== null, () => setFullScreenImage(null), "my-order-image")

  // Use SWR with server-side pagination
  const cacheKey = useMemo(() => 
    user?.id ? `my-orders-${user.id}-page-${currentPage}` : null,
    [user?.id, currentPage]
  )
  
  const { 
    data, 
    isLoading, 
    isValidating, 
    mutate 
  } = useSWR(
    cacheKey,
    () => db.getSalesRepOrdersPaginated({
      salesRepId: user!.id,
      page: currentPage,
      pageSize: ORDERS_PER_PAGE,
      source: "rep",
    }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 30000,
      keepPreviousData: true,
    }
  )

  const orders = data?.orders ?? []
  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.ceil(totalCount / ORDERS_PER_PAGE)

  const refreshOrders = useCallback(() => {
    mutate()
  }, [mutate])

  // Memoize deletable orders
  const deletableOrders = useMemo(
    () => orders.filter((o) => o.status === "draft" || o.status === "pending" || o.status === "printed"),
    [orders],
  )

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

  const selectAllOrders = useCallback(() => {
    const allIds = deletableOrders.map((o) => o.id)
    const allSelected = allIds.every((id) => selectedOrders.has(id))

    if (allSelected) {
      setSelectedOrders(new Set())
    } else {
      setSelectedOrders(new Set(allIds))
    }
  }, [deletableOrders, selectedOrders])

  const bulkDeleteOrders = async () => {
    if (selectedOrders.size === 0) return

    if (confirm(`هل أنت متأكد من حذف ${selectedOrders.size} طلبية؟ لا يمكن التراجع عن هذا الإجراء.`)) {
      const ordersToDelete = new Set(selectedOrders)
      
      // Optimistic update via SWR
      mutate(
        orders.filter((o) => !ordersToDelete.has(o.id)),
        false
      )
      setSelectedOrders(new Set())

      const orderIds = Array.from(ordersToDelete)
      try {
        const orderImages = await getOrderImagesForOrders(orderIds)
        await Promise.all(orderIds.map((orderId) => db.permanentDeleteOrder(orderId)))
        void deleteUnusedOrderImages(orderImages)
        toast({ title: "تم الحذف بنجاح", description: `تم حذف ${ordersToDelete.size} طلبية بنجاح` })
        mutate() // Revalidate
      } catch (error) {
        mutate() // Revert by revalidating
        console.error("Error bulk deleting orders:", error)
        toast({ title: "خطأ في الحذف", description: "حدث خطأ أثناء حذف الطلبيات", variant: "destructive" })
      }
    }
  }

  const viewOrderDetails = useCallback((order: Order) => {
    // Immediately show modal with basic order info - no blocking
    setSelectedOrder(order)
    setIsEditingOrder(false)
    setOrderItems([])
    setOrderDetailsLoading(true)
    
    // Load the complete order record as well as its line items. The paginated
    // list is intentionally lightweight, so it cannot be the source of truth
    // for notes and attached images after submission.
    requestAnimationFrame(() => {
      Promise.all([db.getOrderWithDetails(order.id), db.getOrderItems(order.id)])
        .then(([fullOrder, items]) => {
          startTransition(() => {
            if (fullOrder) setSelectedOrder(fullOrder)
            setOrderItems(items)
            setOrderDetailsLoading(false)
          })
        })
        .catch((error) => {
          console.error("Error loading order details:", error)
          setOrderDetailsLoading(false)
          toast({ title: "تعذر تحميل تفاصيل الطلبية", description: "حاول فتح الطلبية مرة أخرى", variant: "destructive" })
        })
    })
  }, [toast])

  const sendDraftOrder = async (orderId: string) => {
    setActionInProgress(orderId)

    // Optimistic update
    mutate(
      orders.map((o) => (o.id === orderId ? { ...o, status: "pending" as const } : o)),
      false
    )

    try {
      const updatedOrder = await db.updateOrder(orderId, { status: "pending" })
      if (updatedOrder) {
        const users = await db.getUsers()
        const admins = users.filter((u) => u.role === "admin")
        for (const admin of admins) {
          await db.addNotification({
            user_id: admin.id,
            message: `طلبية جديدة من ${user?.full_name || user?.username} للعميل ${updatedOrder.customer_name}`,
            type: "order_submitted",
            is_read: false,
            related_order_id: updatedOrder.id,
          })
        }
        alert("تم إرسال الطلبية للمدير بنجاح!")
        setSelectedOrder(null)
        mutate() // Revalidate
      }
    } catch (error) {
      mutate() // Revert
      console.error("Error sending draft:", error)
      alert("حدث خطأ أثناء إرسال الطلبية")
    } finally {
      setActionInProgress(null)
    }
  }

  const handleOrderSaved = useCallback(
    (updated: Order) => {
      setSelectedOrder(updated)
      setIsEditingOrder(false)
      mutate()
    },
    [mutate],
  )

  const handleEditLocked = useCallback(
    async (orderId: string) => {
      setIsEditingOrder(false)
      toast({ title: t("repOrders.saveLocked"), variant: "destructive" })
      try {
        const fullOrder = await db.getOrderWithDetails(orderId)
        if (fullOrder) setSelectedOrder(fullOrder)
      } catch (error) {
        console.error("[v0] Error refreshing locked order:", error)
      }
      mutate()
    },
    [mutate, toast, t],
  )

  const deleteOrder = async (orderId: string) => {
    if (confirm("هل أنت متأكد من حذف هذه الطلبية؟ لا يمكن التراجع عن هذا الإجراء.")) {
      setActionInProgress(orderId)
      setSelectedOrder(null)

      try {
        const orderImages = await getOrderImagesForOrders([orderId])
        await db.permanentDeleteOrder(orderId)
        void deleteUnusedOrderImages(orderImages)
        mutate() // Revalidate after delete
        toast({ title: "تم الحذف بنجاح", description: "تم حذف الطلبية بنجاح" })
      } catch (error) {
        mutate() // Revert on error
        console.error("Error deleting order:", error)
        toast({ title: "خطأ في الحذف", description: error instanceof Error ? error.message : "حدث خطأ أثناء حذف الطلبية", variant: "destructive" })
      } finally {
        setActionInProgress(null)
      }
    }
  }

  // Show skeleton loading on first load only
  if (isLoading && orders.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">طلبياتي</h2>
            <p className="text-sm text-muted-foreground">جميع الطلبيات والمسودات</p>
          </div>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <OrderSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">طلبياتي</h2>
          <p className="text-sm text-muted-foreground">جميع الطلبيات والمسودات</p>
        </div>
        <div className="flex gap-2">
          {selectedOrders.size > 0 && (
            <Button size="sm" variant="destructive" onClick={bulkDeleteOrders}>
              <Trash2 className="ml-2 h-4 w-4" />
              حذف المحدد ({selectedOrders.size})
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={refreshOrders} disabled={isValidating}>
            <RefreshCw className={`ml-2 h-4 w-4 ${isValidating ? "animate-spin" : ""}`} />
            تحديث
          </Button>
        </div>
      </div>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ShoppingCart className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-center text-muted-foreground">لا توجد طلبيات</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {deletableOrders.length > 0 && (
            <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
              <Checkbox
                checked={deletableOrders.length > 0 && deletableOrders.every((o) => selectedOrders.has(o.id))}
                onCheckedChange={selectAllOrders}
              />
              <span className="text-sm font-medium">تحديد الكل ({deletableOrders.length})</span>
            </div>
          )}

          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              isSelected={selectedOrders.has(order.id)}
              isSelectable={order.status === "draft" || order.status === "pending" || order.status === "printed"}
              actionInProgress={actionInProgress}
              onToggleSelect={toggleOrderSelection}
              onViewDetails={viewOrderDetails}
              onDelete={deleteOrder}
            />
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t">
              <span className="text-sm text-muted-foreground">
                صفحة {currentPage} من {totalPages} ({totalCount} طلبية)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1 || isValidating}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages || isValidating}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={!!selectedOrder}
        onOpenChange={(open) => {
          if (!open && !fullScreenImage) {
            setIsEditingOrder(false)
            setSelectedOrder(null)
          }
        }}
      >
        <DialogContent
          className="max-h-[90vh] overflow-y-auto [&_[data-slot=dialog-close]]:flex [&_[data-slot=dialog-close]]:h-9 [&_[data-slot=dialog-close]]:w-9 [&_[data-slot=dialog-close]]:items-center [&_[data-slot=dialog-close]]:justify-center [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:border [&_[data-slot=dialog-close]]:border-primary/20 [&_[data-slot=dialog-close]]:bg-primary/10 [&_[data-slot=dialog-close]]:text-primary [&_[data-slot=dialog-close]]:opacity-100 [&_[data-slot=dialog-close]]:hover:bg-primary/20 [&_[data-slot=dialog-close]]:shadow-sm"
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
          {selectedOrder &&
            (isEditingOrder ? (
              <RepOrderEditForm
                order={selectedOrder}
                ownerId={user!.id}
                editorName={user?.full_name || user?.username}
                onSaved={handleOrderSaved}
                onCancel={() => setIsEditingOrder(false)}
                onLocked={() => void handleEditLocked(selectedOrder.id)}
              />
            ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">اسم العميل:</span>
                  <span className="font-medium">{selectedOrder.customer_name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">التاريخ:</span>
                  <span className="font-medium numeric">{formatOrderDateTime(selectedOrder.created_at)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">الحالة:</span>
                  <Badge
                    variant={
                      selectedOrder.status === "printed"
                        ? "default"
                        : selectedOrder.status === "draft"
                          ? "secondary"
                          : "secondary"
                    }
                  >
                    {selectedOrder.status === "draft"
                      ? "مسودة"
                      : selectedOrder.status === "printed"
                        ? "جاهزة للاستلام"
                        : "معلقة"}
                  </Badge>
                </div>
                {selectedOrder.last_edited_at && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{t("repOrders.lastEdited")}:</span>
                    <span className="font-medium numeric">{formatOrderDateTime(selectedOrder.last_edited_at)}</span>
                  </div>
                )}
              </div>

              {selectedOrder.status === "pending" && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  <Pencil className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("repOrders.editableNotice")}</span>
                </div>
              )}
              {selectedOrder.status === "printed" && (
                <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("repOrders.lockedNotice")}</span>
                </div>
              )}

              {selectedOrder?.text_order && (
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                  <p className="text-sm font-semibold text-blue-900 mb-2">ملاحظات الطلبية:</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{selectedOrder.text_order}</p>
                </div>
              )}

              {selectedOrder.images && selectedOrder.images.length > 0 && (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 font-semibold">
                    <ImageIcon className="h-4 w-4" />
                    الصور المرفقة ({selectedOrder.images.length}):
                  </h4>
                  <LazyImageGrid
                    images={selectedOrder.images}
                    onImageClick={(img) => setFullScreenImage(img)}
                    maxVisible={4}
                    imageClassName="h-32 border"
                    enableLightbox={false}
                  />
                </div>
              )}

              <div className="space-y-2">
                <h4 className="font-semibold">الأصناف:</h4>
                {orderDetailsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    <span className="mr-2 text-sm text-muted-foreground">جاري تحميل التفاصيل...</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {orderItems.map((item) => (
                      <div key={item.id} className="flex justify-between rounded-lg bg-muted p-2 text-sm">
                        <div className="flex-1">
                          <p className="font-medium">{item.product_name}</p>
                          <p className="text-xs text-muted-foreground numeric">الكمية: {item.quantity}</p>
                        </div>
                        {item.price > 0 && (
                          <span className="font-medium numeric">{(item.price * item.quantity).toFixed(2)} د.ع</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedOrder.total > 0 && (
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>المجموع:</span>
                  <span className="numeric">{selectedOrder.total.toFixed(2)} د.ع</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {selectedOrder.status === "pending" && (
                  <Button
                    onClick={() => setIsEditingOrder(true)}
                    variant="outline"
                    className="flex-1"
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    <Pencil className="ml-2 h-4 w-4" />
                    {t("repOrders.editOrder")}
                  </Button>
                )}
                {selectedOrder.status === "draft" && (
                  <Button
                    onClick={() => sendDraftOrder(selectedOrder.id)}
                    className="flex-1"
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    <Send className="ml-2 h-4 w-4" />
                    إرسال الطلبية للمدير
                  </Button>
                )}
                {(selectedOrder.status === "draft" ||
                  selectedOrder.status === "pending" ||
                  selectedOrder.status === "printed") && (
                  <Button
                    onClick={() => deleteOrder(selectedOrder.id)}
                    variant="destructive"
                    className="flex-1"
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    <Trash2 className="ml-2 h-4 w-4" />
                    حذف
                  </Button>
                )}
              </div>
            </div>
            ))}
        </DialogContent>
      </Dialog>

      <ImageLightbox
        isOpen={!!fullScreenImage}
        imageUrl={fullScreenImage}
        onClose={() => setFullScreenImage(null)}
        alt="صورة الطلبية"
      />
    </div>
  )
}
