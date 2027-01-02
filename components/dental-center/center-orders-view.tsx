"use client"

import { useCallback, useMemo, useState } from "react"
import useSWR from "swr"
import { Edit, Image as ImageIcon, Loader2, Package, Plus, RefreshCw, Send, Trash2 } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { db, type Order, type OrderStatus } from "@/lib/database"
import { formatDl, getIndicativeTotal, parseCenterOrderItems } from "@/lib/dental-center"
import { formatOrderDate, formatOrderDateTime } from "@/lib/format-date"
import { useLanguage } from "@/lib/language-context"
import { Badge } from "@/components/ui/badge"
import { OrderSourceBadge } from "@/components/order-source-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { LazyImageGrid } from "@/components/ui/lazy-image"
import { ImageLightbox } from "@/components/ui/image-lightbox"
import { useHistoryOverlay } from "@/lib/history-navigation"
import { CenterInvoiceSummary } from "@/components/dental-center/center-invoice-summary"
import { toast } from "sonner"
import { deleteUnusedOrderImages, getOrderImagesForOrders } from "@/lib/order-image-upload"

const ORDERS_PER_PAGE = 10

interface CenterOrdersViewProps {
  refreshKey?: number
  onEditOrder: (order: Order) => void
  onCreateOrder: () => void
}

function statusLabel(status: OrderStatus, t: (key: string) => string) {
  if (status === "draft") return t("center.orderStatusDraft")
  if (status === "printed") return t("center.orderStatusPrinted")
  return t("center.orderStatusPending")
}

function statusVariant(status: OrderStatus): "default" | "secondary" {
  return status === "draft" ? "secondary" : "default"
}

function OrderSkeleton() {
  return (
    <Card className="animate-pulse">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="h-5 w-20 rounded bg-muted" />
          <div className="h-5 w-16 rounded bg-muted" />
        </div>
        <div className="h-4 w-40 rounded bg-muted" />
        <div className="h-8 w-full rounded bg-muted" />
      </CardContent>
    </Card>
  )
}

export function CenterOrdersView({ refreshKey = 0, onEditOrder, onCreateOrder }: CenterOrdersViewProps) {
  const { user } = useAuth()
  const { t, language } = useLanguage()
  const [currentPage, setCurrentPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<"active" | "printed">("active")
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [actionInProgress, setActionInProgress] = useState<string | null>(null)
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null)

  useHistoryOverlay(selectedOrder !== null, () => setSelectedOrder(null), "center-order-details")
  useHistoryOverlay(fullScreenImage !== null, () => setFullScreenImage(null), "center-order-image")

  const centerName = user?.full_name || user?.username || ""

  const cacheKey = user?.id
    ? `center-orders-${user.id}-${statusFilter}-page-${currentPage}-${refreshKey}`
    : null
  const { data, isLoading, isValidating, mutate } = useSWR(
    cacheKey,
    () =>
      db.getSalesRepOrdersPaginated({
        salesRepId: user!.id,
        page: currentPage,
        pageSize: ORDERS_PER_PAGE,
        source: "dental_center",
        statusFilter,
      }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 15000,
      keepPreviousData: true,
    },
  )

  const orders = data?.orders ?? []
  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.ceil(totalCount / ORDERS_PER_PAGE)

  const selectedItems = useMemo(
    () => (selectedOrder ? parseCenterOrderItems(selectedOrder.items) : []),
    [selectedOrder],
  )

  const viewOrderDetails = useCallback(
    (order: Order) => {
      setSelectedOrder(order)
      setDetailsLoading(true)
      db.getOwnOrder(order.id, user!.id, "dental_center")
        .then((fullOrder) => {
          if (fullOrder) setSelectedOrder(fullOrder)
        })
        .catch((error) => {
          console.error("[v0] Error loading center order details:", error)
          toast.error(t("center.loadingOrder"))
        })
        .finally(() => setDetailsLoading(false))
    },
    [user, t],
  )

  const sendDraft = async (orderId: string) => {
    if (!user?.id) return
    if (!window.confirm(t("center.sendConfirm"))) return

    setActionInProgress(orderId)
    try {
      const updated = await db.updateOwnDraftOrder(orderId, user.id, { status: "pending" })
      if (!updated) throw new Error(t("center.draftNotEditable"))
      await db.notifyAdminsForCenterOrder(orderId, centerName)
      toast.success(t("center.sendSuccess"))
      setSelectedOrder(updated)
      mutate()
    } catch (error) {
      console.error("[v0] Error sending center draft:", error)
      toast.error(error instanceof Error && error.message ? error.message : t("center.sendError"))
    } finally {
      setActionInProgress(null)
    }
  }

  const deleteDraft = async (orderId: string) => {
    if (!user?.id) return
    if (!window.confirm(t("center.deleteConfirm"))) return

    setActionInProgress(orderId)
    try {
      const orderImages = await getOrderImagesForOrders([orderId])
      const deleted = await db.deleteOwnDraftOrder(orderId, user.id)
      if (!deleted) throw new Error(t("center.draftNotEditable"))
      void deleteUnusedOrderImages(orderImages)
      toast.success(t("center.deleteSuccess"))
      setSelectedOrder(null)
      if (orders.length === 1 && currentPage > 1) {
        setCurrentPage((page) => page - 1)
      } else {
        mutate()
      }
    } catch (error) {
      console.error("[v0] Error deleting center draft:", error)
      toast.error(error instanceof Error && error.message ? error.message : t("center.deleteDraft"))
    } finally {
      setActionInProgress(null)
    }
  }

  if (isLoading && orders.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold">{t("center.myOrders")}</h2>
          <p className="text-sm text-muted-foreground">{centerName}</p>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((index) => (
            <OrderSkeleton key={index} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{t("center.myOrders")}</h2>
          <p className="truncate text-sm text-muted-foreground">{centerName}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => mutate()} disabled={isValidating}>
          <RefreshCw className={`ml-2 h-4 w-4 ${isValidating ? "animate-spin" : ""}`} aria-hidden="true" />
          {t("center.refresh")}
        </Button>
      </div>

      <div
        className="flex gap-2 rounded-xl bg-secondary/50 p-1"
        role="group"
        aria-label={t("center.myOrders")}
      >
        <Button
          type="button"
          size="sm"
          variant={statusFilter === "active" ? "default" : "ghost"}
          aria-pressed={statusFilter === "active"}
          className="flex-1"
          onClick={() => {
            setCurrentPage(1)
            setStatusFilter("active")
          }}
        >
          {t("center.openOrders")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={statusFilter === "printed" ? "default" : "ghost"}
          aria-pressed={statusFilter === "printed"}
          className="flex-1"
          onClick={() => {
            setCurrentPage(1)
            setStatusFilter("printed")
          }}
        >
          {t("center.readyOrders")}
        </Button>
      </div>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Package className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-bold text-foreground">
                {statusFilter === "printed" ? t("center.noReadyOrders") : t("center.noOpenOrders")}
              </p>
              <p className="text-sm text-muted-foreground">
                {statusFilter === "printed"
                  ? t("center.noReadyOrdersDescription")
                  : t("center.noOpenOrdersDescription")}
              </p>
            </div>
            {statusFilter === "active" && (
              <Button onClick={onCreateOrder}>
                <Plus className="ml-2 h-4 w-4" aria-hidden="true" />
                {t("center.createFirstOrder")}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {orders.map((order) => {
              const items = parseCenterOrderItems(order.items)
              const total =
                typeof order.total_price === "number" && Number.isFinite(order.total_price)
                  ? order.total_price
                  : getIndicativeTotal(items)

              return (
                <Card key={order.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={statusVariant(order.status)}>{statusLabel(order.status, t)}</Badge>
                          <OrderSourceBadge source="dental_center" />
                          <span className="numeric text-xs font-semibold text-muted-foreground">
                            {formatOrderDate(order.created_at)}
                          </span>
                        </div>
                        <p className="truncate text-sm font-bold text-foreground">
                          {order.customer_name || centerName}
                        </p>
                        <p className="text-xs font-semibold text-muted-foreground">
                          {items.length > 0
                            ? `${items.length} ${language === "ar" ? "صنف" : "items"}`
                            : t("center.noItems")}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="numeric text-base font-extrabold text-primary" dir="ltr">
                          {formatDl(total)}
                        </span>
                        <Button size="sm" variant="outline" onClick={() => viewOrderDetails(order)}>
                          {t("center.orderDetails")}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-4">
              <span className="text-sm text-muted-foreground">
                {language === "ar"
                  ? `صفحة ${currentPage} من ${totalPages} (${totalCount} طلبية)`
                  : `Page ${currentPage} of ${totalPages} (${totalCount} orders)`}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={currentPage === 1 || isValidating}
                  aria-label={language === "ar" ? "الصفحة السابقة" : "Previous page"}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={currentPage === totalPages || isValidating}
                  aria-label={language === "ar" ? "الصفحة التالية" : "Next page"}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open && !fullScreenImage) setSelectedOrder(null)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("center.orderDetails")}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(selectedOrder.status)}>
                    {statusLabel(selectedOrder.status, t)}
                  </Badge>
                  <OrderSourceBadge source="dental_center" />
                </div>
                <span className="numeric text-xs font-semibold text-muted-foreground">
                  {formatOrderDateTime(selectedOrder.created_at)}
                </span>
              </div>

              {detailsLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {t("center.loadingOrder")}
                </div>
              ) : (
                <CenterInvoiceSummary
                  centerName={selectedOrder.customer_name || centerName}
                  items={selectedItems}
                  total={selectedOrder.total_price ?? undefined}
                />
              )}

              {selectedOrder.notes && (
                <div className="rounded-xl border border-border bg-secondary/40 p-3">
                  <p className="mb-1 text-xs font-bold text-muted-foreground">{t("center.orderNote")}</p>
                  <p className="whitespace-pre-wrap text-sm text-foreground">{selectedOrder.notes}</p>
                </div>
              )}

              {selectedOrder.images && selectedOrder.images.length > 0 && (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 text-sm font-bold">
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                    {t("center.attachedImages")} ({selectedOrder.images.length})
                  </h4>
                  <LazyImageGrid
                    images={selectedOrder.images}
                    onImageClick={(image) => setFullScreenImage(image)}
                    maxVisible={4}
                    imageClassName="h-28 border"
                    enableLightbox={false}
                  />
                </div>
              )}

              {selectedOrder.status === "draft" && !detailsLoading && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    className="flex-1"
                    onClick={() => {
                      const order = selectedOrder
                      setSelectedOrder(null)
                      onEditOrder(order)
                    }}
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    <Edit className="ml-2 h-4 w-4" aria-hidden="true" />
                    {t("center.editOrder")}
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => sendDraft(selectedOrder.id)}
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    {actionInProgress === selectedOrder.id ? (
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="ml-2 h-4 w-4" aria-hidden="true" />
                    )}
                    {actionInProgress === selectedOrder.id ? t("center.sendingOrder") : t("center.sendOrder")}
                  </Button>
                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={() => deleteDraft(selectedOrder.id)}
                    disabled={actionInProgress === selectedOrder.id}
                  >
                    <Trash2 className="ml-2 h-4 w-4" aria-hidden="true" />
                    {t("center.deleteDraft")}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ImageLightbox
        isOpen={Boolean(fullScreenImage)}
        imageUrl={fullScreenImage}
        onClose={() => setFullScreenImage(null)}
        alt={t("center.attachedImages")}
      />
    </div>
  )
}
