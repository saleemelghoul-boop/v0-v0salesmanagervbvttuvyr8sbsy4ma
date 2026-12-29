"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { AlertTriangle, Loader2, ShieldAlert, Trash2 } from "lucide-react"
import { db, type User as CenterAccount } from "@/lib/database"
import { parseCenterProfile } from "@/lib/dental-center"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface CenterDeleteDialogProps {
  center: CenterAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void | Promise<unknown>
}

export function CenterDeleteDialog({ center, open, onOpenChange, onDeleted }: CenterDeleteDialogProps) {
  const { t } = useLanguage()
  const [step, setStep] = useState<1 | 2>(1)
  const [orderCount, setOrderCount] = useState<number | null>(null)
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [ordersLoadFailed, setOrdersLoadFailed] = useState(false)
  const [confirmName, setConfirmName] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open || !center) return
    let cancelled = false

    setStep(1)
    setOrderCount(null)
    setLoadingOrders(true)
    setOrdersLoadFailed(false)
    setConfirmName("")
    setDeleting(false)
    setError("")

    db.getDentalCenterOrderIds(center.id)
      .then((orderIds) => {
        if (!cancelled) setOrderCount(orderIds.length)
      })
      .catch((loadError) => {
        console.error("[v0] Error loading dental center orders:", loadError)
        if (!cancelled) setOrdersLoadFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoadingOrders(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, center])

  const handleOpenChange = (nextOpen: boolean) => {
    if (deleting) return
    onOpenChange(nextOpen)
  }

  const expectedName = (center?.full_name || "").trim()
  const typedName = confirmName.trim()
  const nameMatches = expectedName.length > 0 && typedName === expectedName
  const showMismatch = typedName.length > 0 && !nameMatches

  const handleDelete = async () => {
    if (!center || !nameMatches || deleting) return

    setDeleting(true)
    setError("")
    try {
      await db.deleteDentalCenter(center.id)
      toast.success(t("center.deletePermanentSuccess"))
      await onDeleted()
      onOpenChange(false)
    } catch (deleteError) {
      setError(
        deleteError instanceof Error && deleteError.message ? deleteError.message : t("center.deleteError"),
      )
    } finally {
      setDeleting(false)
    }
  }

  const profile = center ? parseCenterProfile(center.email) : null
  const phone = center?.phone || center?.username || ""

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
            {step === 1 ? (
              <ShieldAlert className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">
              {step === 1 ? t("center.deleteTitle") : t("center.deleteStep2Title")}
            </DialogTitle>
            <DialogDescription className="text-center">
              {step === 1 ? t("center.deleteDescription") : t("center.deleteStep2Description")}
            </DialogDescription>
          </div>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-4">
            {center && profile && (
              <dl className="space-y-1.5 rounded-xl bg-secondary/40 p-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("center.centerLabel")}</dt>
                  <dd className="min-w-0 break-words text-end font-bold text-foreground" dir="auto">
                    {center.full_name}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("center.doctorLabel")}</dt>
                  <dd className="min-w-0 break-words text-end font-semibold text-foreground" dir="auto">
                    {profile.doctorName || t("center.notProvided")}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("center.phoneLabel")}</dt>
                  <dd className="numeric min-w-0 font-semibold text-foreground" dir="ltr">
                    {phone || t("center.notProvided")}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("center.deleteOrdersCount")}</dt>
                  <dd className="numeric min-w-0 font-semibold text-foreground">
                    {loadingOrders ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-label={t("center.loading")} />
                    ) : ordersLoadFailed ? (
                      <span className="text-xs font-semibold text-destructive">{t("center.deleteOrdersLoadError")}</span>
                    ) : orderCount && orderCount > 0 ? (
                      orderCount
                    ) : (
                      <span className="text-xs font-semibold text-muted-foreground">{t("center.deleteNoOrders")}</span>
                    )}
                  </dd>
                </div>
              </dl>
            )}

            <ul className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-semibold leading-relaxed text-foreground">
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("center.deleteWarningAccount")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("center.deleteWarningOrders")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("center.deleteWarningPermanent")}</span>
              </li>
            </ul>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={deleting}>
                {t("button.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => setStep(2)}
                disabled={loadingOrders || deleting}
              >
                {t("center.deleteContinue")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-secondary/40 p-3 text-center">
              <p className="text-xs font-semibold text-muted-foreground">{t("center.centerLabel")}</p>
              <p className="mt-1 break-words text-base font-extrabold text-foreground" dir="auto">
                {center?.full_name}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="center-delete-confirm">{t("center.deleteTypeLabel")}</Label>
              <Input
                id="center-delete-confirm"
                value={confirmName}
                onChange={(event) => setConfirmName(event.target.value)}
                placeholder={t("center.deleteTypePlaceholder")}
                autoComplete="off"
                dir="auto"
                disabled={deleting}
                aria-invalid={showMismatch}
                aria-describedby={showMismatch ? "center-delete-mismatch" : undefined}
              />
              {showMismatch && (
                <p id="center-delete-mismatch" role="alert" className="text-xs font-semibold text-destructive">
                  {t("center.deleteConfirmMismatch")}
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

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button type="button" variant="outline" onClick={() => setStep(1)} disabled={deleting}>
                {t("center.deleteBack")}
              </Button>
              <Button type="button" variant="destructive" onClick={handleDelete} disabled={!nameMatches || deleting}>
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                )}
                {deleting ? t("center.deleting") : t("center.deleteFinal")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
