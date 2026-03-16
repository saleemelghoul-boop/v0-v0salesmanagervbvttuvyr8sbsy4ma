"use client"

import { useEffect, useState } from "react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"

export function ExitConfirmation() {
  const [showDialog, setShowDialog] = useState(false)
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)

    // Handle browser back button and page unload
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
      setShowDialog(true)
      return ""
    }

    const handlePopState = (e: PopStateEvent) => {
      e.preventDefault()
      setShowDialog(true)
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    window.addEventListener("popstate", handlePopState)

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
      window.removeEventListener("popstate", handlePopState)
    }
  }, [])

  if (!isClient) return null

  return (
    <AlertDialog open={showDialog} onOpenChange={setShowDialog}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>تأكيد الخروج</AlertDialogTitle>
          <AlertDialogDescription>
            هل تريد حقاً الخروج من التطبيق؟ قد تفقد البيانات غير المحفوظة.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex gap-3">
          <AlertDialogCancel className="flex-1">
            البقاء في التطبيق
          </AlertDialogCancel>
          <AlertDialogAction className="flex-1 bg-destructive hover:bg-destructive/90">
            الخروج
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
