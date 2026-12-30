"use client"

import type React from "react"
import { useState } from "react"
import { AlertTriangle, Loader2 } from "lucide-react"
import { ForamenMark } from "@/components/brand/foramen-logo"
import { useAuth } from "@/lib/auth-context"
import { db } from "@/lib/database"
import { isValidPhoneDigits, normalizePhone } from "@/lib/phone"
import { takePortalOrigin } from "@/lib/history-navigation"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface RegisterCenterDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const emptyForm = {
  centerName: "",
  doctorName: "",
  phone: "",
  location: "",
  address: "",
  password: "",
  confirmPassword: "",
}

export function RegisterCenterDialog({ open, onOpenChange }: RegisterCenterDialogProps) {
  const { startSession } = useAuth()
  const { t } = useLanguage()
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const updateField = (field: keyof typeof emptyForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const passwordsMismatch =
    Boolean(form.confirmPassword) && form.password.trim() !== form.confirmPassword.trim()

  const handleOpenChange = (nextOpen: boolean) => {
    if (submitting) return
    if (!nextOpen) {
      setForm(emptyForm)
      setError("")
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError("")

    const centerName = form.centerName.trim()
    const doctorName = form.doctorName.trim()
    const address = form.address.trim()
    const phoneDigits = normalizePhone(form.phone)
    const password = form.password.trim()
    const confirmPassword = form.confirmPassword.trim()

    if (!centerName || !doctorName || !address || !phoneDigits || !password || !confirmPassword) {
      setError(t("center.requiredFields"))
      return
    }
    if (!isValidPhoneDigits(phoneDigits)) {
      setError(t("center.phoneInvalid"))
      return
    }
    if (password.length < 6) {
      setError(t("center.passwordTooShort"))
      return
    }
    if (password !== confirmPassword) {
      setError(t("center.passwordMismatch"))
      return
    }

    setSubmitting(true)
    try {
      const user = await db.registerDentalCenter({
        centerName,
        doctorName,
        phone: phoneDigits,
        location: form.location,
        address,
        password,
      })
      startSession(user, true)
      if (takePortalOrigin()) {
        window.history.back()
      } else {
        window.location.replace("/centers")
      }
    } catch (registrationError) {
      setError(
        registrationError instanceof Error && registrationError.message
          ? registrationError.message
          : t("center.registerError"),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg" dir="rtl">
        <DialogHeader className="space-y-3">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary ring-1 ring-border">
            <ForamenMark className="h-9 w-9" />
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-xl font-bold">{t("center.registerTitle")}</DialogTitle>
            <DialogDescription className="text-center">{t("center.registerDescription")}</DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="flex items-start gap-2.5 rounded-xl border border-accent/30 bg-accent-soft px-3 py-2.5 text-sm font-semibold leading-relaxed text-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" strokeWidth={2} aria-hidden="true" />
            <span className="min-w-0 flex-1">{t("center.passwordWarning")}</span>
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="center-name">{t("center.centerName")}</Label>
              <Input
                id="center-name"
                value={form.centerName}
                onChange={(event) => updateField("centerName", event.target.value)}
                autoComplete="organization"
                required
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="doctor-name">{t("center.doctorName")}</Label>
              <Input
                id="doctor-name"
                value={form.doctorName}
                onChange={(event) => updateField("doctorName", event.target.value)}
                autoComplete="name"
                required
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="center-phone">{t("center.phone")}</Label>
              <Input
                id="center-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                autoComplete="tel"
                placeholder="09XXXXXXXX"
                required
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="center-location">
                {t("center.locationOptional")}
              </Label>
              <Input
                id="center-location"
                value={form.location}
                onChange={(event) => updateField("location", event.target.value)}
                placeholder={t("center.locationPlaceholder")}
                autoComplete="off"
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="center-address">{t("center.address")}</Label>
            <Input
              id="center-address"
              value={form.address}
              onChange={(event) => updateField("address", event.target.value)}
              autoComplete="street-address"
              required
              disabled={submitting}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="center-password">{t("center.password")}</Label>
              <Input
                id="center-password"
                type="password"
                dir="ltr"
                value={form.password}
                onChange={(event) => updateField("password", event.target.value)}
                autoComplete="new-password"
                required
                minLength={6}
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="center-confirm-password">{t("center.confirmPassword")}</Label>
              <Input
                id="center-confirm-password"
                type="password"
                dir="ltr"
                value={form.confirmPassword}
                onChange={(event) => updateField("confirmPassword", event.target.value)}
                autoComplete="new-password"
                required
                minLength={6}
                disabled={submitting}
                aria-invalid={passwordsMismatch}
                aria-describedby={passwordsMismatch ? "center-password-mismatch" : undefined}
              />
              {passwordsMismatch && (
                <p id="center-password-mismatch" role="alert" className="text-xs font-semibold text-destructive">
                  {t("center.passwordMismatch")}
                </p>
              )}
            </div>
          </div>

          <Button type="submit" className="h-12 w-full text-base font-bold" disabled={submitting}>
            {submitting && <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? t("center.submitting") : t("center.submitRegistration")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
