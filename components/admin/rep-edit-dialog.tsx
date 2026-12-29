"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { Loader2, UserCog } from "lucide-react"
import { db, type User as RepAccount } from "@/lib/database"
import { isValidPhoneDigits, normalizePhone } from "@/lib/phone"
import { useLanguage } from "@/lib/language-context"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

interface RepEditDialogProps {
  rep: RepAccount | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void | Promise<unknown>
}

const emptyForm = {
  fullName: "",
  username: "",
  phone: "",
}

export function RepEditDialog({ rep, open, onOpenChange, onSaved }: RepEditDialogProps) {
  const { t } = useLanguage()
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !rep) return
    setForm({
      fullName: rep.full_name || "",
      username: rep.username || "",
      phone: rep.phone || "",
    })
    setError("")
    setSaving(false)
  }, [open, rep])

  const updateField = (field: keyof typeof emptyForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (saving) return
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!rep) return

    setError("")
    const fullName = form.fullName.trim()
    const username = form.username.trim()
    const phoneRaw = form.phone.trim()
    const phoneDigits = phoneRaw ? normalizePhone(phoneRaw) : ""

    if (!fullName || !username) {
      setError(t("rep.requiredFields"))
      return
    }
    if (phoneRaw && !isValidPhoneDigits(phoneDigits)) {
      setError(t("rep.phoneInvalid"))
      return
    }

    setSaving(true)
    try {
      await db.updateSalesRep(rep.id, {
        fullName,
        username,
        phone: phoneDigits,
      })
      toast.success(t("rep.editSuccess"))
      await onSaved()
      onOpenChange(false)
    } catch (updateError) {
      setError(
        updateError instanceof Error && updateError.message ? updateError.message : t("rep.editError"),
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
            <UserCog className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <DialogTitle className="text-center text-lg font-extrabold">{t("rep.editTitle")}</DialogTitle>
            <DialogDescription className="text-center">{t("rep.editDescription")}</DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="edit-rep-full-name">{t("rep.fullName")}</Label>
            <Input
              id="edit-rep-full-name"
              value={form.fullName}
              onChange={(event) => updateField("fullName", event.target.value)}
              autoComplete="name"
              required
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-rep-username">{t("rep.username")}</Label>
              <Input
                id="edit-rep-username"
                value={form.username}
                onChange={(event) => updateField("username", event.target.value)}
                autoComplete="username"
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-rep-phone">{t("rep.phoneOptional")}</Label>
              <Input
                id="edit-rep-phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                autoComplete="tel"
                placeholder="09XXXXXXXX"
                disabled={saving}
                aria-describedby="edit-rep-phone-hint"
              />
            </div>
          </div>

          <p id="edit-rep-phone-hint" className="text-xs font-medium leading-relaxed text-muted-foreground">
            {t("rep.phoneHint")}
          </p>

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
              {saving ? t("rep.saving") : t("rep.saveChanges")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
