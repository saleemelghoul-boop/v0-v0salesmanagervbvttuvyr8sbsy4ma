"use client"

import { useEffect } from "react"
import { AlertCircle } from "lucide-react"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error for debugging
    console.error("[v0] Error occurred:", error.message)
  }, [error])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-primary/5 via-secondary/5 to-primary/5 px-4">
      <div className="text-center max-w-md space-y-6">
        <div className="flex justify-center">
          <AlertCircle className="h-16 w-16 text-red-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-foreground">حدث خطأ ما</h2>
          <p className="text-muted-foreground">
            نعتذر عن الإزعاج. حاول تحديث الصفحة أو العودة للصفحة الرئيسية.
          </p>
        </div>
        <button
          onClick={reset}
          className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium"
        >
          حاول مرة أخرى
        </button>
      </div>
    </div>
  )
}
