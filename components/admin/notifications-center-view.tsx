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

export function AdminNotificationsCenterView() {
  const { user } = useAuth()
  const { language } = useLanguage()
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
  const [refreshFailed, setRefreshFailed] = useState(false)
  const isArabic = language === "ar"

  const refresh = async () => {
    setRefreshFailed(false)
    try {
      await refreshNotifications()
    } catch {
      setRefreshFailed(true)
    }
  }

  const loadFailed = Boolean(error) || refreshFailed

  return (
    <section className="flex flex-col gap-4" aria-labelledby="admin-notifications-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="admin-notifications-title" className="text-xl font-bold text-foreground">
            {isArabic ? "مركز الإشعارات" : "Notifications center"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isArabic ? `غير مقروء: ${unreadCount}` : `Unread: ${unreadCount}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" aria-label={isArabic ? `${unreadCount} غير مقروء` : `${unreadCount} unread`}>
            {isArabic ? `${unreadCount} غير مقروء` : `${unreadCount} unread`}
          </Badge>
          {unreadCount > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={() => void markAllAsRead()} disabled={isMarkingAllRead}>
              {isMarkingAllRead ? (
                <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck data-icon="inline-start" aria-hidden="true" />
              )}
              {isArabic ? "تعيين الكل كمقروء" : "Mark all as read"}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => void refresh()} disabled={isValidating}>
            <RefreshCw data-icon="inline-start" className={isValidating ? "animate-spin" : undefined} aria-hidden="true" />
            {isArabic ? "تحديث" : "Refresh"}
          </Button>
        </div>
      </div>

      {loadFailed ? (
        <Card role="alert" className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex flex-col items-start gap-3 p-5">
            <p className="font-semibold text-destructive">
              {isArabic ? "تعذر تحميل الإشعارات" : "Could not load notifications"}
            </p>
            <p className="text-sm text-muted-foreground">
              {isArabic ? "تحقق من الاتصال ثم حاول التحديث مرة أخرى." : "Check your connection and try refreshing again."}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refresh()} disabled={isValidating}>
              {isArabic ? "إعادة المحاولة" : "Try again"}
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12" role="status">
          <RefreshCw className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
          <span className="ms-2 text-sm text-muted-foreground">
            {isArabic ? "جاري تحميل الإشعارات..." : "Loading notifications..."}
          </span>
        </div>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Bell className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium text-foreground">{isArabic ? "لا توجد إشعارات" : "No notifications"}</p>
            <p className="text-sm text-muted-foreground">
              {isArabic ? "ستظهر هنا الإشعارات الموجّهة إلى حسابك." : "Notifications for your account will appear here."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {notifications.map((notification, index) => {
            const Icon = notification.type === "order_submitted" ? Package : notification.type === "order_printed" ? CheckCircle2 : Bell
            return (
              <button
                key={notification.id ?? `${notification.created_at}-${index}`}
                type="button"
                className="w-full rounded-xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={isArabic ? `فتح الإشعار: ${notification.message}` : `Open notification: ${notification.message}`}
                onClick={() => notification.id && void markAsRead(notification.id)}
              >
                <Card className={notification.is_read ? "opacity-75" : "border-primary/35"}>
                  <CardContent className="flex items-start gap-3 p-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{notification.message}</p>
                        {!notification.is_read && <Badge variant="secondary">{isArabic ? "جديد" : "New"}</Badge>}
                      </div>
                      {notification.created_at && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {new Date(notification.created_at).toLocaleString(isArabic ? "ar-SA" : "en-US")}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </button>
            )
          })}
        </div>
      )}
      <NotificationReadDiagnostics diagnostic={lastReadDiagnostic} isArabic={isArabic} />
    </section>
  )
}
