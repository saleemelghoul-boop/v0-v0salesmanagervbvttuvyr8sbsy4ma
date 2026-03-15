"use client"

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react"
import { db } from "@/lib/database"

interface NotificationContextType {
  unreadCount: number
  unreadMessages: number
  refreshNotifications: () => Promise<void>
  requestPushPermission: () => Promise<boolean>
  isPushEnabled: boolean
}

const NotificationContext = createContext<NotificationContextType | null>(null)

export function NotificationProvider({ children, userId }: { children: ReactNode; userId: string }) {
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [isPushEnabled, setIsPushEnabled] = useState(false)

  const refreshNotifications = useCallback(async () => {
    if (!userId) return

    try {
      const [notifications, broadcastMessages] = await Promise.all([db.getNotifications(), db.getBroadcastMessages()])

      // Count unread notifications for this user
      const myUnread = notifications.filter((n) => n.user_id === userId && !n.is_read).length

      // Count active broadcast messages (last 24 hours)
      const now = new Date().getTime()
      const twentyFourHours = 24 * 60 * 60 * 1000
      const activeMessages = broadcastMessages.filter((m) => {
        const messageTime = new Date(m.created_at).getTime()
        return m.is_active && now - messageTime < twentyFourHours
      }).length

      setUnreadCount(myUnread)
      setUnreadMessages(activeMessages)

      if ("setAppBadge" in navigator && typeof navigator.setAppBadge === "function") {
        const totalBadge = myUnread + activeMessages
        if (totalBadge > 0) {
          navigator.setAppBadge(totalBadge)
        } else {
          navigator.clearAppBadge?.()
        }
      }
    } catch (error) {
      // Silently fail in production to prevent console spam
    }
  }, [userId])

  const requestPushPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      return false
    }

    try {
      const permission = await Notification.requestPermission()
      const enabled = permission === "granted"
      setIsPushEnabled(enabled)

      if (enabled) {
        // Store permission state
        if (typeof window !== "undefined") {
          localStorage.setItem("pushEnabled", "true")
        }
      }

      return enabled
    } catch (error) {
      return false
    }
  }, [])

  useEffect(() => {
    if (userId) {
      refreshNotifications()
      // Increased interval from 30s to 5 minutes to reduce server load
      const interval = setInterval(refreshNotifications, 300000)
      return () => clearInterval(interval)
    }
  }, [userId, refreshNotifications])

  useEffect(() => {
    // Check if push was previously enabled
    const wasEnabled = typeof window !== "undefined" && localStorage.getItem("pushEnabled") === "true"
    if (wasEnabled && "Notification" in window) {
      setIsPushEnabled(Notification.permission === "granted")
    }
  }, [])

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        unreadMessages,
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
      icon: icon || "/logo.png",
      badge: "/icon-192.png",
      tag: `triaq-${Date.now()}`,
      requireInteraction: false,
    })

    notification.onclick = () => {
      if (typeof window !== "undefined") {
        window.focus()
      }
      notification.close()
    }

    return true
  } catch (error) {
    return false
  }
}
