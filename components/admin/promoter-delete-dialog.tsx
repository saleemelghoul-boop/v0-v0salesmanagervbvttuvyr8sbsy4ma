"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { AlertTriangle, Loader2, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deletePromoter, type PromoterTarget } from "@/lib/promoter-visits"

interface PromoterDeleteDialogProps {
  promoter: PromoterTarget | null
  visitCount: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void | Promise<unknown>
}

export function PromoterDeleteDialog({
  promoter,
  visitCount,
  open,
  onOpenChange,
  onDeleted,
}: PromoterDeleteDialogProps) {
  const [confirmName, setConfirmName] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    setConfirmName("")
    setDeleting(false)
    setError("")
  }, [open, promoter?.key])

  const handleOpenChange = (nextOpen: boolean) => {
    if (deleting) return
    onOpenChange(nextOpen)
  }

  const displayName = (promoter?.name || "").trim()
  const typedName = confirmName.trim()
  const nameMatches = displayName.length > 0 && typedName === displayName
  const showMismatch = typedName.length > 0 && !nameMatches

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!promoter || !nameMatches || deleting) return

    setDeleting(true)
    setError("")
    try {
      await deletePromoter(promoter.key)
      await onDeleted()
      onOpenChange(false)
    } catch (deleteError) {
      setError(
        deleteError instanceof Error && deleteError.message
          ? deleteError.message
          : "تعذر حذف المندوب. حاول مرة أخرى.",
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
            <AlertTriangle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">حذف المندوب نهائياً</DialogTitle>
            <DialogDescription className="text-center">
              سيتم حذف بيانات المندوب وجميع زياراته المسجلة، ولا يمكن التراجع عن هذا الإجراء.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleDelete} className="space-y-4" noValidate>
          {promoter && (
            <dl className="space-y-1.5 rounded-xl bg-secondary/40 p-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-xs font-semibold text-muted-foreground">المندوب</dt>
                <dd className="min-w-0 break-words text-end font-bold text-foreground" dir="auto">
                  {displayName}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-xs font-semibold text-muted-foreground">رقم الهاتف</dt>
                <dd className="numeric min-w-0 font-semibold text-foreground" dir="ltr">
                  {promoter.phone || "غير متوفر"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-xs font-semibold text-muted-foreground">الزيارات المحذوفة</dt>
                <dd className="numeric font-extrabold text-destructive">{visitCount}</dd>
              </div>
            </dl>
          )}

          <ul className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-semibold leading-relaxed text-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
              <span className="min-w-0 flex-1">تُحذف جميع زيارات المندوب وملاحظاته ومواقعه نهائياً.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
              <span className="min-w-0 flex-1">يُحذف رمز الدخول المرتبط بالمندوب.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
              <span className="min-w-0 flex-1">يمكن للمندوب التسجيل من جديد لاحقاً كحساب جديد.</span>
            </li>
          </ul>

          <div className="space-y-2">
            <Label htmlFor="promoter-delete-confirm">
              اكتب اسم المندوب <span className="font-bold text-foreground">{displayName}</span> للتأكيد
            </Label>
            <Input
              id="promoter-delete-confirm"
              value={confirmName}
              onChange={(event) => setConfirmName(event.target.value)}
              placeholder="اكتب الاسم هنا"
              autoComplete="off"
              dir="auto"
              disabled={deleting}
              aria-invalid={showMismatch || undefined}
              aria-describedby={showMismatch ? "promoter-delete-mismatch" : undefined}
            />
            {showMismatch && (
              <p id="promoter-delete-mismatch" role="alert" className="text-xs font-semibold text-destructive">
                الاسم غير مطابق لاسم المندوب.
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm font-semibold text-destructive"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={deleting}>
              إلغاء
            </Button>
            <Button type="submit" variant="destructive" disabled={!nameMatches || deleting}>
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              {deleting ? "جاري الحذف..." : "حذف نهائي"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
