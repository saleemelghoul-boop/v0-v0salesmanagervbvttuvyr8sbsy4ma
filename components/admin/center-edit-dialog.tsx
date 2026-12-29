"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { Building2, Loader2 } from "lucide-react"
import { db, type User as CenterAccount } from "@/lib/database"
import { parseCenterProfile } from "@/lib/dental-center"
import { isValidPhoneDigits, normalizePhone } from "@/lib/phone"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface CenterEditDialogProps {
  center: CenterAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void | Promise<unknown>
}

const emptyForm = {
  centerName: "",
  doctorName: "",
  phone: "",
  location: "",
  address: "",
}

export function CenterEditDialog({ center, open, onOpenChange, onSaved }: CenterEditDialogProps) {
  const { t } = useLanguage()
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !center) return
    const profile = parseCenterProfile(center.email)
    setForm({
      centerName: center.full_name || "",
      doctorName: profile.doctorName || "",
      phone: center.phone || center.username || "",
      location: profile.location || "",
      address: profile.address || "",
    })
    setError("")
    setSaving(false)
  }, [open, center])

  const updateField = (field: keyof typeof emptyForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving) return
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!center) return

    setError("")
    const centerName = form.centerName.trim()
    const doctorName = form.doctorName.trim()
    const address = form.address.trim()
    const phoneDigits = normalizePhone(form.phone)

    if (!centerName || !doctorName || !address || !phoneDigits) {
      setError(t("center.requiredFields"))
      return
    }
    if (!isValidPhoneDigits(phoneDigits)) {
      setError(t("center.phoneInvalid"))
      return
    }

    setSaving(true)
    try {
      await db.updateDentalCenter(center.id, {
        centerName,
        doctorName,
        phone: phoneDigits,
        location: form.location,
        address,
      })
      toast.success(t("center.editSuccess"))
      await onSaved()
      onOpenChange(false)
    } catch (updateError) {
      setError(
        updateError instanceof Error && updateError.message ? updateError.message : t("center.editError"),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Building2 className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">{t("center.editTitle")}</DialogTitle>
            <DialogDescription className="text-center">{t("center.editDescription")}</DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-center-name">{t("center.centerName")}</Label>
              <Input
                id="edit-center-name"
                value={form.centerName}
                onChange={(event) => updateField("centerName", event.target.value)}
                autoComplete="organization"
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-center-doctor">{t("center.doctorName")}</Label>
              <Input
                id="edit-center-doctor"
                value={form.doctorName}
                onChange={(event) => updateField("doctorName", event.target.value)}
                autoComplete="name"
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-center-phone">{t("center.phone")}</Label>
              <Input
                id="edit-center-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                autoComplete="tel"
                placeholder="09XXXXXXXX"
                required
                disabled={saving}
                aria-describedby="edit-center-phone-hint"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-center-location">{t("center.locationOptional")}</Label>
              <Input
                id="edit-center-location"
                value={form.location}
                onChange={(event) => updateField("location", event.target.value)}
                placeholder={t("center.locationPlaceholder")}
                autoComplete="off"
                disabled={saving}
              />
            </div>
          </div>

          <p id="edit-center-phone-hint" className="text-xs font-medium leading-relaxed text-muted-foreground">
            {t("center.phoneHint")}
          </p>

          <div className="space-y-2">
            <Label htmlFor="edit-center-address">{t("center.address")}</Label>
            <Input
              id="edit-center-address"
              value={form.address}
              onChange={(event) => updateField("address", event.target.value)}
              autoComplete="street-address"
              required
              disabled={saving}
            />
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
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              {t("button.cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? t("center.saving") : t("center.saveChanges")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
