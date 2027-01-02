"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { db, type Notification } from "@/lib/database"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Bell, CheckCircle2, CreditCard, Package, PencilLine, Trash2, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"

const getTimeBasedGreeting = (): { ar: string; en: string } => {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) {
    return { ar: "صباح الخير", en: "Good Morning" }
  } else if (hour >= 12 && hour < 17) {
    return { ar: "مساء الخير", en: "Good Afternoon" }
  } else if (hour >= 17 && hour < 21) {
    return { ar: "مساء النور", en: "Good Evening" }
  } else {
    return { ar: "مساء الخير", en: "Good Evening" }
  }
}

const isMessageExpired = (sentAt: string): boolean => {
  const sentTime = new Date(sentAt).getTime()
  const now = new Date().getTime()
  const twentyFourHours = 24 * 60 * 60 * 1000
  return now - sentTime > twentyFourHours
}

const parseBroadcastMessage = (message: string): { text: string; sentAt: string; type: string } | null => {
  try {
    const parsed = JSON.parse(message)
    if (parsed.text && parsed.sentAt) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export function NotificationsView() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [greeting, setGreeting] = useState(getTimeBasedGreeting())

  useEffect(() => {
    if (!user?.id) return

    loadNotifications()
    // Reduce polling frequency to 120 seconds to prevent overload
    const interval = setInterval(loadNotifications, 120000)
    const handleRealtimeUpdate = () => void loadNotifications()
    window.addEventListener("foramen:notifications-updated", handleRealtimeUpdate)

    const greetingInterval = setInterval(() => {
      setGreeting(getTimeBasedGreeting())
    }, 60000)

    return () => {
      clearInterval(interval)
      clearInterval(greetingInterval)
      window.removeEventListener("foramen:notifications-updated", handleRealtimeUpdate)
    }
  }, [user?.id])

  const loadNotifications = async () => {
    try {
      const allNotifications = await db.getNotifications()

      const safeNotifications = Array.isArray(allNotifications) ? allNotifications : []

      const myNotifications = safeNotifications
        .filter((n) => n.user_id === user?.id && n.type !== "broadcast")
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      setNotifications(myNotifications)
      setLoadError(false)
      setLoading(false)
    } catch (error) {
      console.error("[v0] Error loading notifications:", error)
      setLoadError(true)
      setLoading(false)
    }
  }

  const markAsRead = async (notificationId: string) => {
    try {
      await db.deleteNotification(notificationId)
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId))
    } catch (error) {
      console.error("Error marking notification as read:", error)
    }
  }

  const markAllAsRead = async () => {
    try {
      const unreadNotifications = notifications.filter((n) => !n.is_read)
      for (const n of unreadNotifications) {
        await db.deleteNotification(n.id)
      }
      setNotifications([])
    } catch (error) {
      console.error("Error marking all as read:", error)
    }
  }

  const deleteNotification = async (notificationId: string) => {
    if (!confirm("هل تريد حذف هذا الإشعار؟")) return

    try {
      await db.deleteNotification(notificationId)
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId))
    } catch (error) {
      console.error("Error deleting notification:", error)
    }
  }

  const getNotificationStyle = (type: string, message?: string) => {
    if (type === "system" && message) {
      if (message.startsWith("تعديل طلبية")) {
        return {
          bgColor: "bg-amber-50 dark:bg-amber-900/20",
          iconBg: "bg-amber-100",
          icon: <PencilLine className="h-5 w-5 text-amber-600" />,
          title: "تعديل طلبية قبل الطباعة",
          borderColor: "border-amber-200",
        }
      }
      if (message.startsWith("حوالة جديدة")) {
        return {
          bgColor: "bg-blue-50 dark:bg-blue-900/20",
          iconBg: "bg-blue-100",
          icon: <CreditCard className="h-5 w-5 text-blue-600" />,
          title: "حوالة جديدة",
          borderColor: "border-blue-200",
        }
      }
      if (message.startsWith("تم اعتماد حوالتك")) {
        return {
          bgColor: "bg-green-50 dark:bg-green-900/20",
          iconBg: "bg-green-100",
          icon: <CheckCircle2 className="h-5 w-5 text-green-600" />,
          title: "تم اعتماد الحوالة",
          borderColor: "border-green-200",
        }
      }
      if (message.startsWith("تم رفض حوالتك")) {
        return {
          bgColor: "bg-red-50 dark:bg-red-900/20",
          iconBg: "bg-red-100",
          icon: <XCircle className="h-5 w-5 text-red-600" />,
          title: "تم رفض الحوالة",
          borderColor: "border-red-200",
        }
      }
    }
    switch (type) {
      case "order_printed":
        return {
          bgColor: "bg-green-50 dark:bg-green-900/20",
          iconBg: "bg-green-100",
          icon: <CheckCircle2 className="h-5 w-5 text-green-600" />,
          title: "تم طباعة الطلبية",
          borderColor: "border-green-200",
        }
      case "order_submitted":
        return {
          bgColor: "bg-blue-50 dark:bg-blue-900/20",
          iconBg: "bg-blue-100",
          icon: <Package className="h-5 w-5 text-blue-600" />,
          title: "طلبية جديدة",
          borderColor: "border-blue-200",
        }
      default:
        return {
          bgColor: "bg-gray-50 dark:bg-gray-900/20",
          iconBg: "bg-gray-100",
          icon: <Bell className="h-5 w-5 text-gray-600" />,
          title: "إشعار",
          borderColor: "border-gray-200",
        }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="mt-2 text-sm text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <Card role="alert" className="border-destructive/40 bg-destructive/5">
        <CardContent className="flex flex-col items-start gap-3 p-5">
          <p className="font-semibold text-destructive">تعذر تحميل الإشعارات</p>
          <p className="text-sm text-muted-foreground">تحقق من الاتصال ثم حاول مرة أخرى.</p>
          <Button size="sm" variant="outline" onClick={() => void loadNotifications()}>
            إعادة المحاولة
          </Button>
        </CardContent>
      </Card>
    )
  }

  const unreadNotifications = notifications.filter((n) => !n.is_read)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">الإشعارات</h2>
          <p className="text-sm text-muted-foreground">
            {unreadNotifications.length > 0 ? `${unreadNotifications.length} إشعار جديد` : "لا توجد إشعارات جديدة"}
          </p>
        </div>
        {unreadNotifications.length > 0 && (
          <Button size="sm" variant="outline" onClick={markAllAsRead}>
            تحديد الكل كمقروء
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bell className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-center text-muted-foreground">لا توجد إشعارات</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const style = getNotificationStyle(notification.type, notification.message)
            return (
              <Card key={notification.id} className={`${notification.is_read ? "opacity-60" : "border-primary/50"}`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${style.iconBg}`}
                    >
                      {style.icon}
                    </div>

                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">{style.title}</h3>
                            {!notification.is_read && (
                              <Badge className="bg-primary/20 text-primary text-xs">جديد</Badge>
                            )}
                          </div>

                          <p className="mt-1 text-sm text-muted-foreground">{notification.message}</p>

                          <p className="mt-2 text-xs text-muted-foreground">
                            {new Date(notification.created_at).toLocaleString("ar-SA")}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2 flex gap-2">
                        {!notification.is_read && (
                          <Button size="sm" variant="ghost" onClick={() => markAsRead(notification.id)}>
                            تحديد كمقروء
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteNotification(notification.id)}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="ml-1 h-4 w-4" />
                          حذف
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
