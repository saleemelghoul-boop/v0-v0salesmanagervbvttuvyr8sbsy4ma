"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { AlertTriangle, Loader2, ShieldAlert, Trash2 } from "lucide-react"
import { db, type User as RepAccount } from "@/lib/database"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface RepDeleteDialogProps {
  rep: RepAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void | Promise<unknown>
}

export function RepDeleteDialog({ rep, open, onOpenChange, onDeleted }: RepDeleteDialogProps) {
  const { t } = useLanguage()
  const [step, setStep] = useState<1 | 2>(1)
  const [ordersCount, setOrdersCount] = useState<number | null>(null)
  const [customersCount, setCustomersCount] = useState<number | null>(null)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [summaryLoadFailed, setSummaryLoadFailed] = useState(false)
  const [confirmName, setConfirmName] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open || !rep) return
    let cancelled = false

    setStep(1)
    setOrdersCount(null)
    setCustomersCount(null)
    setLoadingSummary(true)
    setSummaryLoadFailed(false)
    setConfirmName("")
    setDeleting(false)
    setError("")

    db.getSalesRepDeleteSummary(rep.id)
      .then((summary) => {
        if (cancelled) return
        setOrdersCount(summary.orders)
        setCustomersCount(summary.customers)
      })
      .catch((loadError) => {
        console.error("[v0] Error loading sales rep delete summary:", loadError)
        if (!cancelled) setSummaryLoadFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoadingSummary(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, rep])

  const handleOpenChange = (nextOpen: boolean) => {
    if (deleting) return
    onOpenChange(nextOpen)
  }

  const displayName = (rep?.full_name || rep?.username || "").trim()
  const typedName = confirmName.trim()
  const nameMatches = displayName.length > 0 && typedName === displayName
  const showMismatch = typedName.length > 0 && !nameMatches

  const handleDelete = async () => {
    if (!rep || !nameMatches || deleting) return

    setDeleting(true)
    setError("")
    try {
      await db.deleteSalesRep(rep.id)
      toast.success(t("rep.deletePermanentSuccess"))
      await onDeleted()
      onOpenChange(false)
    } catch (deleteError) {
      setError(
        deleteError instanceof Error && deleteError.message ? deleteError.message : t("rep.deleteError"),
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
            {step === 1 ? (
              <ShieldAlert className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            )}
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">
              {step === 1 ? t("rep.deleteTitle") : t("rep.deleteStep2Title")}
            </DialogTitle>
            <DialogDescription className="text-center">
              {step === 1 ? t("rep.deleteDescription") : t("rep.deleteStep2Description")}
            </DialogDescription>
          </div>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-4">
            {rep && (
              <dl className="space-y-1.5 rounded-xl bg-secondary/40 p-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("rep.repLabel")}</dt>
                  <dd className="min-w-0 break-words text-end font-bold text-foreground" dir="auto">
                    {displayName}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("rep.loginLabel")}</dt>
                  <dd className="min-w-0 break-words text-end font-semibold text-foreground" dir="auto">
                    {rep.username || t("rep.notProvided")}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("rep.phoneLabel")}</dt>
                  <dd className="numeric min-w-0 font-semibold text-foreground" dir="ltr">
                    {rep.phone || t("rep.notProvided")}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("rep.deleteOrdersCount")}</dt>
                  <dd className="numeric min-w-0 font-semibold text-foreground">
                    {loadingSummary ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-label={t("rep.loading")} />
                    ) : summaryLoadFailed ? (
                      <span className="text-xs font-semibold text-destructive">{t("rep.deleteLoadError")}</span>
                    ) : ordersCount && ordersCount > 0 ? (
                      ordersCount
                    ) : (
                      <span className="text-xs font-semibold text-muted-foreground">{t("rep.deleteNoOrders")}</span>
                    )}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-semibold text-muted-foreground">{t("rep.deleteCustomersCount")}</dt>
                  <dd className="numeric min-w-0 font-semibold text-foreground">
                    {loadingSummary ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-label={t("rep.loading")} />
                    ) : summaryLoadFailed ? (
                      <span className="text-xs font-semibold text-destructive">{t("rep.deleteLoadError")}</span>
                    ) : customersCount && customersCount > 0 ? (
                      customersCount
                    ) : (
                      <span className="text-xs font-semibold text-muted-foreground">
                        {t("rep.deleteNoCustomers")}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            )}

            <ul className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-semibold leading-relaxed text-foreground">
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("rep.deleteWarningAccount")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("rep.deleteWarningOrders")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("rep.deleteWarningFinance")}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t("rep.deleteWarningPermanent")}</span>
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
                disabled={loadingSummary || deleting}
              >
                {t("rep.deleteContinue")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-secondary/40 p-3 text-center">
              <p className="text-xs font-semibold text-muted-foreground">{t("rep.repLabel")}</p>
              <p className="mt-1 break-words text-base font-extrabold text-foreground" dir="auto">
                {displayName}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rep-delete-confirm">{t("rep.deleteTypeLabel")}</Label>
              <Input
                id="rep-delete-confirm"
                value={confirmName}
                onChange={(event) => setConfirmName(event.target.value)}
                placeholder={t("rep.deleteTypePlaceholder")}
                autoComplete="off"
                dir="auto"
                disabled={deleting}
                aria-invalid={showMismatch}
                aria-describedby={showMismatch ? "rep-delete-mismatch" : undefined}
              />
              {showMismatch && (
                <p id="rep-delete-mismatch" role="alert" className="text-xs font-semibold text-destructive">
                  {t("rep.deleteConfirmMismatch")}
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
                {t("rep.deleteBack")}
              </Button>
              <Button type="button" variant="destructive" onClick={handleDelete} disabled={!nameMatches || deleting}>
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                )}
                {deleting ? t("rep.deleting") : t("rep.deleteFinal")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
