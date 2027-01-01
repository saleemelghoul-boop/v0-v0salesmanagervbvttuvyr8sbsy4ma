"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import useSWR from "swr"
import { db } from "@/lib/database"

// Separate fetcher for notifications only - broadcast messages use global cache
const fetchNotifications = (userId: string) => db.getNotifications({ userId })

export function useNotifications(userId: string) {
  const [unreadMessages, setUnreadMessages] = useState(0)
  const userIdRef = useRef(userId)

  // Keep ref in sync
  useEffect(() => {
    userIdRef.current = userId
  }, [userId])

  // Use SWR for notifications with longer cache time
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    userId ? `notifications-${userId}` : null,
    () => fetchNotifications(userId),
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
    (notification) => notification.user_id === userId && notification.type !== "broadcast",
  )
  const unreadCount = notifications.filter((notification) => !notification.is_read).length

  // Refresh function
  const refreshNotifications = useCallback(() => mutate(), [mutate])

  useEffect(() => {
    const handleUpdated = () => {
      void mutate()
    }
    window.addEventListener("foramen:notifications-updated", handleUpdated)
    return () => window.removeEventListener("foramen:notifications-updated", handleUpdated)
  }, [mutate])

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

  return { notifications, unreadCount, unreadMessages, error, isLoading, isValidating, refreshNotifications }
}
