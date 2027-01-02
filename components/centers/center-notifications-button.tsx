"use client"

import { useState } from "react"
import { Bell, CheckCheck, CheckCircle2, Loader2, Package, RefreshCw } from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { useLanguage } from "@/lib/language-context"
import { useNotifications } from "@/hooks/use-notifications"
import { NotificationReadDiagnostics } from "@/components/notifications/notification-read-diagnostics"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export function CenterNotificationsButton() {
  const { user } = useAuth()
  const { language } = useLanguage()
  const [open, setOpen] = useState(false)
  const {
    notifications,
    unreadCount,
    error,
    isLoading,
    isValidating,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
    isMarkingAllRead,
    lastReadDiagnostic,
  } = useNotifications(user?.id ?? "")
  const isArabic = language === "ar"

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="relative size-10 shrink-0 rounded-2xl border-brand-navy/20 bg-card text-primary hover:bg-secondary/70"
        aria-label={isArabic ? `الإشعارات، ${unreadCount} غير مقروء` : `Notifications, ${unreadCount} unread`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Bell className="size-5" strokeWidth={2.25} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -end-1.5 -top-1.5 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-extrabold leading-none text-destructive-foreground ring-2 ring-background" aria-hidden="true">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] gap-4 overflow-hidden p-4 sm:max-w-xl sm:p-6">
          <DialogHeader className="pe-8 text-start">
            <DialogTitle>{isArabic ? "إشعارات المركز" : "Center notifications"}</DialogTitle>
            <DialogDescription>
              {isArabic
                ? `الإشعارات الخاصة بحسابك فقط · ${unreadCount} غير مقروء`
                : `Only notifications for your account · ${unreadCount} unread`}
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="secondary">
                {isArabic ? `${unreadCount} غير مقروء` : `${unreadCount} unread`}
              </Badge>
              <div className="flex flex-wrap items-center gap-2">
                {unreadCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void markAllAsRead()}
                    disabled={isMarkingAllRead || !user?.id}
                  >
                    {isMarkingAllRead ? (
                      <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCheck data-icon="inline-start" aria-hidden="true" />
                    )}
                    {isArabic ? "تعيين الكل كمقروء" : "Mark all as read"}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void refreshNotifications()}
                  disabled={isValidating || !user?.id}
                >
                  <RefreshCw data-icon="inline-start" className={isValidating ? "animate-spin" : undefined} aria-hidden="true" />
                  {isArabic ? "تحديث" : "Refresh"}
                </Button>
              </div>
            </div>

            <div className="max-h-[58dvh] overflow-y-auto overscroll-contain pe-1">
              {error ? (
                <Card role="alert" className="border-destructive/40 bg-destructive/5">
                  <CardContent className="flex flex-col items-start gap-3 p-4">
                    <p className="font-semibold text-destructive">
                      {isArabic ? "تعذر تحميل الإشعارات" : "Could not load notifications"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {isArabic ? "تحقق من الاتصال ثم حاول التحديث." : "Check your connection and try refreshing."}
                    </p>
                  </CardContent>
                </Card>
              ) : isLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground" role="status">
                  <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
                  {isArabic ? "جاري تحميل الإشعارات..." : "Loading notifications..."}
                </div>
              ) : notifications.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                    <Bell className="size-8 text-muted-foreground" aria-hidden="true" />
                    <p className="font-medium text-foreground">
                      {isArabic ? "لا توجد إشعارات" : "No notifications"}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <ul className="flex flex-col gap-2">
                  {notifications.map((notification, index) => {
                    const Icon = notification.type === "order_submitted"
                      ? Package
                      : notification.type === "order_printed"
                        ? CheckCircle2
                        : Bell

                    return (
                      <li key={notification.id ?? `${notification.created_at}-${index}`}>
                        <button
                          type="button"
                          className="w-full rounded-xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={isArabic ? `فتح الإشعار: ${notification.message}` : `Open notification: ${notification.message}`}
                          onClick={() => notification.id && void markAsRead(notification.id)}
                        >
                          <Card className={notification.is_read ? "opacity-75" : "border-primary/35"}>
                            <CardContent className="flex items-start gap-3 p-3.5">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <Icon className="size-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="break-words text-sm font-semibold text-foreground">
                                    {notification.message}
                                  </p>
                                  {!notification.is_read && (
                                    <Badge variant="secondary">{isArabic ? "جديد" : "New"}</Badge>
                                  )}
                                </div>
                                {notification.created_at && (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {new Date(notification.created_at).toLocaleString(isArabic ? "ar-SA" : "en-US")}
                                  </p>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <NotificationReadDiagnostics diagnostic={lastReadDiagnostic} isArabic={isArabic} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
