"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { db, type Notification as AppNotification } from "@/lib/database"
import {
  describeNotification,
  detectNotificationState,
  getServiceWorkerRegistration,
  showLocalNotification,
  type NotificationPermissionState,
} from "@/lib/browser-notifications"

const POLL_INTERVAL_MS = 6000
const COUNT_REFRESH_INTERVAL_MS = 30000
const SEEN_LIMIT = 200
const NOTIFICATIONS_UPDATED_EVENT = "foramen:notifications-updated"

export type PushState = NotificationPermissionState | "loading" | "enabling"

interface NotificationContextType {
  unreadCount: number
  unreadMessages: number
  pendingTransfers: number
  refreshNotifications: () => Promise<void>
  requestPushPermission: () => Promise<boolean>
  enableNotifications: () => Promise<boolean>
  disableNotifications: () => void
  sendTestNotification: () => Promise<boolean>
  isPushEnabled: boolean
  pushState: PushState
  muted: boolean
}

const NotificationContext = createContext<NotificationContextType | null>(null)

function seenStorageKey(userId: string) {
  return `foramen:notifications-seen:${userId}`
}

function mutedStorageKey(userId: string) {
  return `foramen:notifications-muted:${userId}`
}

function readSeenIds(userId: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(seenStorageKey(userId)) || "[]")
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []
  } catch {
    return []
  }
}

function writeSeenIds(userId: string, ids: Iterable<string>) {
  try {
    localStorage.setItem(seenStorageKey(userId), JSON.stringify(Array.from(ids).slice(-SEEN_LIMIT)))
  } catch {
    // Storage can be unavailable in private browsing; in-memory dedupe still works for this session.
  }
}

export function NotificationProvider({ children, userId }: { children: ReactNode; userId: string }) {
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [pendingTransfers, setPendingTransfers] = useState(0)
  const [pushState, setPushState] = useState<PushState>("loading")
  const [muted, setMuted] = useState(false)
  const [prefsLoaded, setPrefsLoaded] = useState(false)

  const seenRef = useRef<Set<string>>(new Set())
  const optimisticReadIdsRef = useRef<Set<string>>(new Set())
  const baselineReadyRef = useRef(false)
  const pollingRef = useRef(false)

  const refreshNotifications = useCallback(async () => {
    if (!userId) return

    try {
      const [notifications, broadcastMessages, transfers] = await Promise.all([
        db.getNotifications({ userId }),
        db.getBroadcastMessages(),
        db.getPendingBankTransfers(),
      ])

      const myUnread = notifications.filter(
        (n) => n.user_id === userId && !n.is_read && n.type !== "broadcast",
      ).length

      const now = new Date().getTime()
      const twentyFourHours = 24 * 60 * 60 * 1000
      const activeMessages = broadcastMessages.filter((m) => {
        const messageTime = new Date(m.created_at).getTime()
        return m.is_active && now - messageTime < twentyFourHours
      }).length

      const pendingCount = transfers.filter((t) => t.status === "pending").length

      setUnreadCount(myUnread)
      optimisticReadIdsRef.current.clear()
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

  useEffect(() => {
    if (typeof navigator === "undefined" || typeof navigator.setAppBadge !== "function") return

    const totalBadge = unreadCount + unreadMessages + pendingTransfers
    if (totalBadge > 0) {
      void navigator.setAppBadge(totalBadge)
    } else {
      void navigator.clearAppBadge?.()
    }
  }, [unreadCount, unreadMessages, pendingTransfers])

  const syncPermissionState = useCallback(() => {
    const next = detectNotificationState()
    setPushState((prev) => (prev === "enabling" ? prev : next))
  }, [])

  useEffect(() => {
    if (!userId) return
    try {
      setMuted(localStorage.getItem(mutedStorageKey(userId)) === "1")
    } catch {
      setMuted(false)
    }
    setPrefsLoaded(true)
    syncPermissionState()

    const handleFocus = () => syncPermissionState()
    const handleVisibility = () => syncPermissionState()
    window.addEventListener("focus", handleFocus)
    window.addEventListener("online", handleFocus)
    document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      window.removeEventListener("focus", handleFocus)
      window.removeEventListener("online", handleFocus)
      document.removeEventListener("visibilitychange", handleVisibility)
    }
  }, [userId, syncPermissionState])

  const enableNotifications = useCallback(async () => {
    if (typeof window === "undefined" || !userId) return false

    const detected = detectNotificationState()
    if (detected === "granted") {
      try {
        localStorage.setItem(mutedStorageKey(userId), "0")
      } catch {
        // Ignore storage failures; state below still enables polling for this session.
      }
      setMuted(false)
      return true
    }
    if (detected !== "default") {
      setPushState(detected)
      return false
    }

    setPushState("enabling")
    try {
      const permission = await Notification.requestPermission()
      const next: PushState =
        permission === "granted" ? "granted" : permission === "denied" ? "denied" : "default"
      setPushState(next)

      if (next === "granted") {
        try {
          localStorage.setItem(mutedStorageKey(userId), "0")
        } catch {
          // Ignore storage failures.
        }
        setMuted(false)
        await getServiceWorkerRegistration()
        await showLocalNotification("تم تفعيل الإشعارات", {
          body: "ستصلك إشعارات الطلبيات والحوالات فوراً على هذا الجهاز.",
          tag: "foramen-welcome",
        })
        window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT))
        return true
      }
      return false
    } catch (error) {
      console.error("[v0] Error requesting notification permission:", error)
      setPushState(detectNotificationState())
      return false
    }
  }, [userId])

  const disableNotifications = useCallback(() => {
    if (!userId) return
    try {
      localStorage.setItem(mutedStorageKey(userId), "1")
    } catch {
      // Ignore storage failures.
    }
    setMuted(true)
    baselineReadyRef.current = false
  }, [userId])

  const sendTestNotification = useCallback(async () => {
    await getServiceWorkerRegistration()
    return showLocalNotification("إشعار تجريبي", {
      body: "الإشعارات تعمل على هذا الجهاز بنجاح.",
      tag: `foramen-test-${Date.now()}`,
    })
  }, [])

  useEffect(() => {
    if (!userId) return
    void refreshNotifications()
    const interval = window.setInterval(() => void refreshNotifications(), COUNT_REFRESH_INTERVAL_MS)
    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{
        userId?: string
        notificationId?: string
        isRead?: boolean
        unreadCount?: number
      }>).detail

      if (detail?.userId === userId && detail.notificationId && typeof detail.isRead === "boolean") {
        if (typeof detail.unreadCount === "number" && Number.isFinite(detail.unreadCount)) {
          optimisticReadIdsRef.current.delete(detail.notificationId)
          setUnreadCount(detail.unreadCount)
        } else if (detail.isRead) {
          if (!optimisticReadIdsRef.current.has(detail.notificationId)) {
            optimisticReadIdsRef.current.add(detail.notificationId)
            setUnreadCount((count) => Math.max(0, count - 1))
          }
        } else if (optimisticReadIdsRef.current.delete(detail.notificationId)) {
          setUnreadCount((count) => count + 1)
        }
        return
      }

      void refreshNotifications()
    }
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated)
    }
  }, [userId, refreshNotifications])

  useEffect(() => {
    if (!userId || !prefsLoaded || pushState !== "granted" || muted) return

    let cancelled = false
    seenRef.current = new Set(readSeenIds(userId))
    baselineReadyRef.current = false
    pollingRef.current = false

    const poll = async () => {
      if (cancelled || pollingRef.current) return
      pollingRef.current = true
      try {
        const all = await db.getNotifications({ userId })
        const mine = (Array.isArray(all) ? all : [])
          .filter(
            (n): n is AppNotification & { id: string } =>
              Boolean(n.id) && n.user_id === userId && n.type !== "broadcast",
          )
          .sort(
            (a, b) =>
              new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime(),
          )

        // Merge IDs recorded by other open tabs so the same alert is never shown twice.
        for (const id of readSeenIds(userId)) seenRef.current.add(id)

        if (!baselineReadyRef.current) {
          // Notifications that already existed before this session are not replayed as new alerts.
          for (const notification of mine) seenRef.current.add(notification.id)
          writeSeenIds(userId, seenRef.current)
          baselineReadyRef.current = true
          return
        }

        const fresh = mine.filter((notification) => !seenRef.current.has(notification.id))
        if (fresh.length === 0) return

        let delivered = 0
        for (const notification of fresh) {
          seenRef.current.add(notification.id)
          const persisted = new Set(readSeenIds(userId))
          if (persisted.has(notification.id)) continue
          persisted.add(notification.id)
          writeSeenIds(userId, persisted)

          const display = describeNotification(notification)
          const shown = await showLocalNotification(display.title, {
            body: display.body,
            tag: `foramen-${notification.id}`,
            data: { url: "/" },
          })
          if (shown) delivered += 1
        }

        if (delivered > 0) {
          window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT))
        }
      } catch (error) {
        console.error("[v0] Error polling notifications for browser alerts:", error)
      } finally {
        pollingRef.current = false
      }
    }

    void poll()
    const interval = window.setInterval(() => void poll(), POLL_INTERVAL_MS)
    const pollWhenVisible = () => {
      if (document.visibilityState === "visible") void poll()
    }
    window.addEventListener("focus", poll)
    window.addEventListener("online", poll)
    document.addEventListener("visibilitychange", pollWhenVisible)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      window.removeEventListener("focus", poll)
      window.removeEventListener("online", poll)
      document.removeEventListener("visibilitychange", pollWhenVisible)
    }
  }, [userId, prefsLoaded, pushState, muted])

  const isPushEnabled = prefsLoaded && pushState === "granted" && !muted

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        unreadMessages,
        pendingTransfers,
        refreshNotifications,
        requestPushPermission: enableNotifications,
        enableNotifications,
        disableNotifications,
        sendTestNotification,
        isPushEnabled,
        pushState,
        muted,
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
  let hash = 5381
  const source = `${title}|${body}`
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 33) ^ source.charCodeAt(index)
  }
  const tag = `foramen-${(hash >>> 0).toString(36)}`
  await getServiceWorkerRegistration()
  return showLocalNotification(title, { body, icon, tag, data: { url: "/" } })
}
