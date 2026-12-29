"use client"

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react"
import { db } from "@/lib/database"

interface NotificationContextType {
  unreadCount: number
  unreadMessages: number
  pendingTransfers: number
  refreshNotifications: () => Promise<void>
  requestPushPermission: () => Promise<boolean>
  isPushEnabled: boolean
}

const NotificationContext = createContext<NotificationContextType | null>(null)

export function NotificationProvider({ children, userId }: { children: ReactNode; userId: string }) {
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [pendingTransfers, setPendingTransfers] = useState(0)
  const [isPushEnabled, setIsPushEnabled] = useState(false)

  const refreshNotifications = useCallback(async () => {
    if (!userId) return

    try {
      const [notifications, broadcastMessages, transfers] = await Promise.all([
        db.getNotifications(),
        db.getBroadcastMessages(),
        db.getPendingBankTransfers(),
      ])

      // Count unread notifications for this user
      const myUnread = notifications.filter((n) => n.user_id === userId && !n.is_read).length

      // Count active broadcast messages (last 24 hours)
      const now = new Date().getTime()
      const twentyFourHours = 24 * 60 * 60 * 1000
      const activeMessages = broadcastMessages.filter((m) => {
        const messageTime = new Date(m.created_at).getTime()
        return m.is_active && now - messageTime < twentyFourHours
      }).length

      // Count pending bank transfers
      const pendingCount = transfers.filter((t) => t.status === "pending").length

      setUnreadCount(myUnread)
      setUnreadMessages(activeMessages)
      setPendingTransfers(pendingCount)

      if ("setAppBadge" in navigator && typeof navigator.setAppBadge === "function") {
        const totalBadge = myUnread + activeMessages + pendingCount
        if (totalBadge > 0) {
          navigator.setAppBadge(totalBadge)
        } else {
          navigator.clearAppBadge?.()
        }
      }
    } catch (error) {
      console.error("[v0] Error refreshing notifications:", error)
    }
  }, [userId])

  const requestPushPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      console.log("[v0] Push notifications not supported")
      return false
    }

    try {
      const permission = await Notification.requestPermission()
      const enabled = permission === "granted"
      setIsPushEnabled(enabled)

      if (enabled) {
        // Store permission state
        localStorage.setItem("pushEnabled", "true")
      }

      return enabled
    } catch (error) {
      console.error("[v0] Error requesting push permission:", error)
      return false
    }
  }, [])

  useEffect(() => {
    if (userId) {
      refreshNotifications()
      const interval = setInterval(refreshNotifications, 30000)
      return () => clearInterval(interval)
    }
  }, [userId, refreshNotifications])

  useEffect(() => {
    // Check if push was previously enabled
    const wasEnabled = localStorage.getItem("pushEnabled") === "true"
    if (wasEnabled && "Notification" in window) {
      setIsPushEnabled(Notification.permission === "granted")
    }
  }, [])

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        unreadMessages,
        pendingTransfers,
        refreshNotifications,
        requestPushPermission,
        isPushEnabled,
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotificationContext() {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error("useNotificationContext must be used within NotificationProvider")
  }
  return context
}

export async function sendPushNotification(title: string, body: string, icon?: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return false
  }

  try {
    const notification = new Notification(title, {
      body,
      icon: icon || "/icon-192.png",
      badge: "/icon-192.png",
      tag: `foramen-${Date.now()}`,
      requireInteraction: false,
    })

    notification.onclick = () => {
      window.focus()
      notification.close()
    }

    return true
  } catch (error) {
    console.error("[v0] Error sending push notification:", error)
    return false
  }
}
