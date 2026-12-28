"use client"

import { useEffect } from "react"
import { isChunkLoadError, reloadForChunkError } from "@/lib/chunk-load-error"

/**
 * Next.js dev rebuilds and new deployments replace chunk files. If the open tab
 * still references an old chunk, reload once to fetch the current build.
 */
export function ChunkLoadRecovery() {
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      if (isChunkLoadError(event.error ?? event.message)) reloadForChunkError()
    }

    const handleRejection = (event: PromiseRejectionEvent) => {
      if (isChunkLoadError(event.reason)) reloadForChunkError()
    }

    window.addEventListener("error", handleError)
    window.addEventListener("unhandledrejection", handleRejection)

    return () => {
      window.removeEventListener("error", handleError)
      window.removeEventListener("unhandledrejection", handleRejection)
    }
  }, [])

  return null
}
