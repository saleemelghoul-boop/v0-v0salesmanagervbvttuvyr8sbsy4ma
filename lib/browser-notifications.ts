const DEFAULT_ICON = "/icon-192.png"
const IOS_DEVICE_PATTERN = /iphone|ipad|ipod/i

export type NotificationPermissionState =
  | "unsupported"
  | "needs-install"
  | "in-frame"
  | "default"
  | "denied"
  | "granted"

export interface LocalNotificationOptions {
  body?: string
  tag?: string
  icon?: string
  data?: { url?: string }
}

export function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false
  return IOS_DEVICE_PATTERN.test(navigator.userAgent)
}

export function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false
  const standaloneMedia = window.matchMedia?.("(display-mode: standalone)").matches ?? false
  const navigatorStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return standaloneMedia || navigatorStandalone
}

export function isInIframe(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

export function detectNotificationState(): NotificationPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return isIOSDevice() && !isStandaloneMode() ? "needs-install" : "unsupported"
  }
  if (!("serviceWorker" in navigator)) {
    return "unsupported"
  }
  if (isIOSDevice() && !isStandaloneMode()) {
    return "needs-install"
  }
  if (isInIframe()) {
    return "in-frame"
  }
  if (Notification.permission === "granted") return "granted"
  if (Notification.permission === "denied") return "denied"
  return "default"
}

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), timeoutMs)
    promise
      .then((value) => resolve(value))
      .catch(() => resolve(null))
      .finally(() => window.clearTimeout(timer))
  })
}

export async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null
  if (!registrationPromise) {
    registrationPromise = (async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js")
        if (registration.active) return registration
        const ready = await withTimeout(navigator.serviceWorker.ready, 4000)
        if (ready) return ready
        return (await navigator.serviceWorker.getRegistration()) ?? null
      } catch (error) {
        console.error("[v0] Error preparing service worker for notifications:", error)
        return null
      }
    })()
  }
  const registration = await registrationPromise
  if (!registration) registrationPromise = null
  return registration
}

export async function showLocalNotification(
  title: string,
  options: LocalNotificationOptions = {},
): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false
  if (Notification.permission !== "granted") return false
  if (isInIframe()) return false

  const payload: NotificationOptions = {
    body: options.body,
    icon: options.icon || DEFAULT_ICON,
    badge: DEFAULT_ICON,
    tag: options.tag,
    data: { url: options.data?.url || "/" },
  }

  try {
    const registration = await getServiceWorkerRegistration()
    if (registration) {
      await registration.showNotification(title, payload)
      return true
    }
    const notification = new Notification(title, payload)
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
    return true
  } catch (error) {
    console.error("[v0] Error showing local notification:", error)
    return false
  }
}

export function describeNotification(notification: {
  type?: string | null
  message?: string | null
}): { title: string; body: string } {
  const message = (notification.message || "").trim()
  const type = notification.type || ""

  if (type === "order_submitted") return { title: "طلبية جديدة", body: message }
  if (type === "order_printed") return { title: "تمت طباعة الطلبية", body: message }
  if (message.startsWith("تعديل طلبية")) return { title: "تعديل طلبية قبل الطباعة", body: message }
  if (message.startsWith("حوالة جديدة")) return { title: "حوالة جديدة", body: message }
  if (message.startsWith("تم اعتماد حوالتك")) return { title: "تم اعتماد الحوالة", body: message }
  if (message.startsWith("تم رفض حوالتك")) return { title: "تم رفض الحوالة", body: message }
  return { title: "إشعار جديد", body: message }
}
