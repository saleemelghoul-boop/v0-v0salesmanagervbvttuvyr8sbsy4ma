"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { db, type NotificationReadDiagnostic } from "@/lib/database"

const fetchNotifications = (userId: string, includeRead: boolean) =>
  db.getNotifications({ userId, unreadOnly: !includeRead })

export function useNotifications(userId: string, options: { includeRead?: boolean } = {}) {
  const includeRead = options.includeRead ?? false
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false)
  const [lastReadDiagnostic, setLastReadDiagnostic] = useState<NotificationReadDiagnostic | null>(null)
  const userIdRef = useRef(userId)

  // Keep ref in sync
  useEffect(() => {
    userIdRef.current = userId
    setLastReadDiagnostic(null)
  }, [userId])

  // Use SWR for notifications with longer cache time
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    userId ? `notifications-${userId}${includeRead ? "-all" : ""}` : null,
    () => fetchNotifications(userId, includeRead),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // 1 minute deduping
      errorRetryCount: 1,
      refreshInterval: 120000, // Auto refresh every 2 minutes
    }
  )

  // Calculate unread count from cached data
  const notifications = (data ?? []).filter(
    (notification) =>
      notification.user_id === userId &&
      notification.type !== "broadcast" &&
      (includeRead || notification.is_read !== true),
  )
  const listUnreadCount = notifications.filter((notification) => notification.is_read === false).length
  const { data: persistedUnreadCount, mutate: mutateUnreadCount } = useSWR(
    userId ? `notification-count-${userId}` : null,
    () => db.getUnreadNotificationCount(userId),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000,
      errorRetryCount: 1,
      refreshInterval: 120000,
    },
  )
  const unreadCount = includeRead ? listUnreadCount : persistedUnreadCount ?? listUnreadCount

  const markAsRead = useCallback(async (notificationId: string) => {
    const current = data ?? []
    const notification = current.find((item) => item.id === notificationId)
    if (!notification) return

    console.info("[v0] markAsRead identity check", {
      appSessionUserId: userId,
      notificationId,
      notificationUserId: notification.user_id,
      userIdMatchesSession: notification.user_id === userId,
      alreadyRead: notification.is_read,
    })

    if (notification.user_id !== userId || notification.is_read) return

    const updated = current.map((item) =>
      item.id === notificationId ? { ...item, is_read: true } : item,
    )
    await mutate(updated, { revalidate: false })
    await mutateUnreadCount((currentCount) => Math.max(0, (currentCount ?? unreadCount) - 1), {
      revalidate: false,
    })

    const event = new CustomEvent("foramen:notifications-updated", {
      detail: { userId, notificationId, isRead: true },
    })
    window.dispatchEvent(event)

    try {
      const diagnostic = await db.markNotificationAsRead(notificationId, userId)
      setLastReadDiagnostic(diagnostic)
      if (diagnostic.error) throw new Error(diagnostic.error.message)
    } catch (error) {
      await mutate(current, { revalidate: false })
      await mutateUnreadCount(unreadCount, { revalidate: false })
      window.dispatchEvent(new CustomEvent("foramen:notifications-updated", {
        detail: { userId, notificationId, isRead: false },
      }))
      const message = error instanceof Error ? error.message : "Unknown database error"
      setLastReadDiagnostic((diagnostic) => diagnostic?.notificationId === notificationId
        ? { ...diagnostic, error: diagnostic.error ?? { message } }
        : {
            notificationId,
            sessionUserId: userId,
            affectedCount: null,
            dataLength: 0,
            returnedRows: [],
            error: { message },
          })
      console.error("[v0] Could not persist notification read state:", error)
      toast.error(`تعذر حفظ قراءة الإشعار: ${message}`)
      return
    }

    try {
      const syncedUnreadCount = await db.getUnreadNotificationCount(userId)
      console.info("[v0] markAsRead unread count sync", {
        source: "public.notifications",
        appSessionUserId: userId,
        unreadCount: syncedUnreadCount,
      })
      await mutateUnreadCount(syncedUnreadCount, { revalidate: false })
      window.dispatchEvent(new CustomEvent("foramen:notifications-updated", {
        detail: { userId, notificationId, isRead: true, unreadCount: syncedUnreadCount },
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown database error"
      console.error("[v0] Could not sync unread notification count:", error)
      toast.error(`تم حفظ القراءة، لكن تعذرت مزامنة عدّاد الإشعارات: ${message}`)
    }
  }, [data, mutate, mutateUnreadCount, unreadCount, userId])

  const markAllAsRead = useCallback(async () => {
    if (!userId || isMarkingAllRead) return

    const unreadIds = (data ?? []).flatMap((notification) =>
      notification.user_id === userId && notification.is_read !== true && notification.type !== "broadcast" && notification.id
        ? [notification.id]
        : [],
    )
    if (unreadIds.length === 0) return

    setIsMarkingAllRead(true)
    try {
      const unreadIdSet = new Set(unreadIds)
      const updated = (data ?? []).map((notification) =>
        notification.id && unreadIdSet.has(notification.id)
          ? { ...notification, is_read: true }
          : notification,
      )
      await mutate(updated, { revalidate: false })
      await mutateUnreadCount((currentCount) => Math.max(0, (currentCount ?? unreadCount) - unreadIds.length), {
        revalidate: false,
      })

      const diagnostics = await Promise.all(unreadIds.map((notificationId) =>
        db.markNotificationAsRead(notificationId, userId),
      ))
      const failedRead = diagnostics.find((diagnostic) => diagnostic.error)
      if (failedRead?.error) throw new Error(failedRead.error.message)

      const syncedUnreadCount = await db.getUnreadNotificationCount(userId)
      await mutateUnreadCount(syncedUnreadCount, { revalidate: false })
      window.dispatchEvent(new CustomEvent("foramen:notifications-updated", {
        detail: { userId, unreadCount: syncedUnreadCount },
      }))
      toast.success("تم تعيين جميع الإشعارات كمقروءة")
    } catch (error) {
      await Promise.allSettled([mutate(), mutateUnreadCount()])
      console.error("[v0] Could not mark all notifications as read:", error)
      toast.error("تعذر تعيين جميع الإشعارات كمقروءة. حاول مرة أخرى.")
    } finally {
      setIsMarkingAllRead(false)
    }
  }, [data, isMarkingAllRead, mutate, mutateUnreadCount, unreadCount, userId])

  // Refresh the unread list and its badge from their database-backed fetchers together.
  const refreshNotifications = useCallback(async () => {
    await Promise.all([mutate(), mutateUnreadCount()])
  }, [mutate, mutateUnreadCount])

  const removeNotifications = useCallback(async (notificationIds: string[]) => {
    const removedIds = new Set(notificationIds)
    await mutate(
      (current = []) => current.filter((notification) => !notification.id || !removedIds.has(notification.id)),
      { revalidate: false },
    )
  }, [mutate])

  useEffect(() => {
    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string; notificationId?: string; isRead?: boolean; unreadCount?: number }>).detail
      if (typeof detail?.unreadCount === "number" && Number.isFinite(detail.unreadCount) && detail.userId === userId) {
        void mutateUnreadCount(detail.unreadCount, { revalidate: false })
      }
      if (!detail?.notificationId || detail.userId !== userId || typeof detail.isRead !== "boolean") {
        void mutate()
        return
      }

      void mutate((current = []) => current.map((notification) =>
        notification.id === detail.notificationId
          ? { ...notification, is_read: detail.isRead! }
          : notification,
      ), { revalidate: false })
    }
    window.addEventListener("foramen:notifications-updated", handleUpdated)
    return () => window.removeEventListener("foramen:notifications-updated", handleUpdated)
  }, [mutate, mutateUnreadCount, userId])

  // Set app badge
  useEffect(() => {
    if ("setAppBadge" in navigator && typeof navigator.setAppBadge === "function") {
      const totalBadge = unreadCount + unreadMessages
      if (totalBadge > 0) {
        ;(navigator as any).setAppBadge(totalBadge)
      } else {
        ;(navigator as any).clearAppBadge?.()
      }
    }
  }, [unreadCount, unreadMessages])

  return {
    notifications,
    unreadCount,
    unreadMessages,
    error,
    isLoading,
    isValidating,
    refreshNotifications,
    removeNotifications,
    markAsRead,
    markAllAsRead,
    isMarkingAllRead,
    lastReadDiagnostic,
  }
}
