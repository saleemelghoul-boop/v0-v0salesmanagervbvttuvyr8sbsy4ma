"use client"

import { useEffect } from "react"

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return

    const hadController = Boolean(navigator.serviceWorker.controller)
    let reloading = false

    const handleControllerChange = () => {
      // Only reload when an update replaces an existing worker, so the page
      // picks up new code instead of running a stale bundle.
      if (!hadController || reloading) return
      reloading = true
      window.location.reload()
    }

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange)

    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        registration.update().catch(() => {})
      })
      .catch((error) => {
        console.log("Service Worker registration failed:", error)
      })

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange)
    }
  }, [])

  return null
}
