import { lazy, type ComponentType } from "react"

const RELOAD_STORAGE_KEY = "chunk-load-reload-at"
const RELOAD_COOLDOWN_MS = 10_000

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error ? `${error.name} ${error.message}` : typeof error === "string" ? error : String(error ?? "")

  return (
    /ChunkLoadError/i.test(message) ||
    /Loading (CSS )?chunk [\w./-]+ failed/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /error loading dynamically imported module/i.test(message)
  )
}

/**
 * Reloads the page to pick up the current build's chunks.
 * Guarded so a persistent failure cannot trap the tab in a reload loop.
 */
export function reloadForChunkError(): boolean {
  if (typeof window === "undefined") return false

  try {
    const lastReload = Number(window.sessionStorage.getItem(RELOAD_STORAGE_KEY) || 0)
    if (Date.now() - lastReload < RELOAD_COOLDOWN_MS) return false
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(Date.now()))
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); a single reload is still safe.
  }

  window.location.reload()
  return true
}

export function lazyWithRetry<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await factory()
    } catch (error) {
      if (!isChunkLoadError(error)) throw error

      try {
        return await factory()
      } catch (retryError) {
        reloadForChunkError()
        throw retryError
      }
    }
  })
}
